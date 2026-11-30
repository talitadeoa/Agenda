# Time Blocking — segunda visualização da semana

Status: implementado. Documento de desenho da feature (visual + interação +
dados). Complementa [DESIGN.md](../DESIGN.md) (tokens/componentes) e
[ARCHITECTURE.md](../ARCHITECTURE.md) (camadas).

## 1. Problema

A semana existente (lista de tarefas por dia) é ótima para organizar o que
fazer, mas não mostra **quando**. O usuário queria uma grade de horários em que
cada tarefa fosse um bloco proporcional à duração, no estilo da referência
enviada (fundo escuro, cartões coloridos, sete colunas, régua de horas).

## 2. Decisões

| Decisão | Por quê |
|---|---|
| Visualização adicional, não substituta | A lista atual continua sendo o padrão; nada dela é alterado. |
| Mesma fonte de dados (`useWeekNotes` → `notes`) | Evita segunda estrutura; o que muda em uma aparece na outra. |
| Horário na própria nota (`start_time`/`end_time`) | Uma tarefa = um registro; sem tabela nova. Nota sem horário continua funcionando. |
| Coluna = `notes.date` | Mover na horizontal é trocar a data da nota (com `startTime` preservado). |
| Snap de 15 min | Precisão previsível, validada nas regras puras. |
| Cores pela primeira `#tag` | Reaproveita o sistema de tags existente em vez de inventar categorias paralelas. |
| Escolha da visão em `localStorage` | Alternância não recarrega a aplicação nem perde a seleção. |

## 3. Dados

```ts
interface NoteBlock {
  // ...campos existentes
  startTime?: string; // "HH:MM" 24h
  endTime?: string;   // "HH:MM" 24h (00:00 = fim do dia)
}
```

- Colunas: `notes.start_time time`, `notes.end_time time` (nullable).
  Migração: `data/time_blocking_migration.sql` / `docs/MIGRATIONS_SUPABASE.md` §8.
- `sanitizeNoteBlock` normaliza ("9:5" não existe; "09:05:00" → "09:05") e
  descarta horário inválido. `endTime` sem `startTime` também é descartado.
- `toDbRow`/`mapDbNoteToNoteBlock` convertem `start_time`/`end_time`.
- CSV de backup ganhou as colunas `startTime`/`endTime` (compatível com backups
  antigos: sem as colunas, nada muda).
- Fim menor que início = termina no dia seguinte: o bloco é desenhado até 24:00
  e o texto do cartão avisa "termina no dia seguinte".

## 4. Regras puras (`app/shared/utils/timeBlocking.ts`)

- `parseTimeToMinutes` / `formatMinutesToTime` / `normalizeTimeValue`
- `snapMinutes` (15 min), `clampBlockStart`, `clampBlockEnd`
- `resolveNoteTimes` (preenche duração padrão de 30 min)
- `assignLanes` (blocos que se sobrepõem dividem a coluna em faixas)
- `buildDayTimeBlocks` / `buildWeekTimeBlocks` (ignora subtarefas)
- `collectWeekCategories`, `categoryColorIndex` (hash estável → 6 cores)
- `resolveTimeWindow` / `resolveHourMarks` (06:00–23:00 com expansão)
- `suggestStartMinutes` (próximo horário livre)
- `applyCategoryToText` (troca a primeira tag sem duplicar)

Testes: `tests/time-blocking.test.js`.

## 5. Componente

`app/components/TimeBlockingView/`

- `TimeBlockingView.tsx`: cabeçalho (7 dias, navegação, `Lista | Time blocking`,
  novo bloco), grade (régua + 7 colunas), cartões, linha de "agora", prévia de
  drag, régua "Sem horário" e rodapé com legenda.
- `TimeBlockingTaskDialog.tsx`: criação/edição (título, dia, início, término,
  categoria, concluída, excluir, subtarefas). Usado também no botão de relógio
  da lista. Na criação há um seletor **Tarefa do dia | Rotina**: no modo rotina o
  diálogo embute o **mesmo editor do menu de rotinas** (`RoutineRow` com
  `showTitle={false}`) — recorrência (semanal/mensal/lunar), "repetir a cada N
  semanas", dias do mês, último dia do mês, fase lunar e subtarefas. Só a seção
  de horário é omitida: o horário vem do slot clicado.
- O diálogo é o **mesmo nos dois formatos** (desktop e mobile), com uma única
  área de rolagem (`.time-blocking-dialog-body`): cabeçalho fixo, corpo rolável e
  ações no fim. No mobile as ações empilham e os alvos de toque sobem para 44 px
  (`@media (max-width: 1024px)` em `styles/time-blocking.css`).

### 5.3 Bloco aberto: rotina e subtarefas

Clicar num cartão abre a edição do que o bloco representa — a mesma regra nos
quatro caminhos (grade desktop, grade mobile, relógio da lista e menu):

| Bloco | O que o diálogo mostra |
|---|---|
| Tarefa com subtarefas | Campos do bloco **e a lista de subtarefas do dia** (concluir, editar, remover, adicionar). Salvar aplica as mudanças nas notas filhas. |
| Tarefa sem subtarefas | Campos do bloco e o atalho "Adicionar subtarefa". |
| Rotina (prévia ou ocorrência) | O **menu de rotinas completo** (`RoutineRow` expandido): recorrência, dias/intervalo/mês/lua, horário (inclusive por dia) e subtarefas do template, além do título e da categoria. O chip de recorrência/horário aparece no topo. |

- A rotina do bloco vem do `RoutineProvider` (`useRoutines`) pelo `routineId` da
  nota/prévia; título e horário exibidos são os do template, não os da nota do
  dia. Subtarefas de ocorrência continuam sendo do dia.
- Salvar a rotina manda o patch inteiro para `onUpdateRoutine` (mesmo caminho do
  menu: `handleUpdateRoutine`), então recorrência/horário/subtarefas têm a mesma
  permanência nas próximas ocorrências.
- Excluir rotina pelo bloco pede confirmação no próprio botão ("Confirmar
  exclusão") e remove a rotina e suas ocorrências; excluir uma tarefa do dia
  continua sendo só daquele dia.
- Para as subtarefas, `TimeBlockingView` recebe `dayNotesByDate` (notas completas
  dos dias) — a grade continua ignorando subtarefas, mas o diálogo precisa
  delas. `RoutineRow` ganhou `commitImmediately` para que as edições do rascunho
  entrem no estado do diálogo a cada tecla (sem debounce que perderia a última
  letra antes de "Salvar").

Interação:

- `pointerdown` no cartão inicia um arraste; o movimento só "acende" depois de
  4 px (assim o clique continua abrindo a edição).
- Vertical muda o início (preservando a duração); horizontal escolhe a coluna
  (dia). O redimensionamento usa a alça inferior e preserva o início.
- Durante o arraste: cartão destacado, prévia na coluna de destino, coluna
  realçada e pill com horário + dia + modo.
- Ao soltar, o commit passa por `onMoveNote` (troca de dia) ou `onUpdateNote`
  (mesmo dia) — em passos de 15 min.

### 5.0 Conteúdo do cartão

- `resolveTimeBlockDensity(durationMin)` decide o conteúdo pela altura:
  `compact` (≤ 45 min) → início + texto na mesma linha, uma linha de clamp;
  `tight` (≤ 90 min) → texto em até duas linhas + intervalo; `full` (> 90 min) →
  texto, intervalo e metadados (rotina, `#tag`, "termina no dia seguinte").
- Motivo: no bloco de 30 min (altura de ~29 px) as três linhas de texto
  estouravam o cartão e o título desaparecia. Agora o texto é a prioridade; a
  categoria continua legível pela cor e a rotina pela borda tracejada.
- Teste: `tests/time-blocking.test.js` (limites 45/90 min).

### 5.0.1 Horário dentro do cartão

O cartão mostra **apenas o texto da nota** (e os metadados em blocos longos). O
horário não é texto: a posição/altura do bloco na grade já o representa, e o
`title` do botão (tooltip) traz `início–término`. Antes, blocos curtos exibiam
`09:00 Texto`, o que roubava a linha que agora é toda do conteúdo.

### 5.1 Espaço vazio da grade

- `pointerdown` no vazio da coluna (fora de cartões e do botão "+") abre a
  criação já no horário do ponteiro: `resolveSlotRangeFromOffset` converte o
  `offsetY` em minutos dentro da janela visível (`resolveTimeWindow`), com snap
  de 15 min e duração padrão de 30 min. O intervalo recua para caber até o fim
  da janela.
- Arrastar a partir do vazio marca o intervalo: prévia (`is-slot`), pill com
  horário e dia, e o diálogo abre com início/término marcados. `pointercancel`
  (gesto que virou scroll no toque) cancela sem abrir nada.
- O diálogo pergunta o que criar: **Tarefa do dia** (`onAddNote`, como antes) ou
  **Rotina** (`onAddRoutine` → `addRoutine(text, type, initial)`), com a
  recorrência completa editada ali (mesmo editor do menu) e o horário do slot.
  Rotinas só aparecem no seletor quando a tela passa `onAddRoutine` (desktop e
  mobile do calendário passam).
- Duplo clique no dia foi substituído por esse fluxo (clique simples no vazio).

### 5.2 Mobile — a semana mobile é a grade de horários

A folha da semana no celular passou a abrir o Time blocking, não a lista de
dias:

| Ação | O que abre |
|---|---|
| Toque na data (topo) | Folha da semana em **Time blocking** (`variant="day"`) |
| Ícone ao lado do calendário (na folha) | **Lista** de dias — a visualização semanal anterior |
| Mesmo ícone, de novo | Volta para a grade |
| Calendário aberto pela folha | Dia escolhido volta para a grade, na semana dele |

- A escolha do formato fica em `mobileWeekLayout` (`features/mobile/store`), com
  `time-blocking` como padrão. O toque na data sempre reabre na grade; a lista é
  uma escolha explícita do usuário.
- `TimeBlockingView` ganhou `variant` (`week` | `day`) e `showToolbar`. No
  variante `day` os sete dias viram faixas empilhadas: cada faixa tem cabeçalho
  próprio (dia + contagem de blocos + `+`), régua de horas à esquerda e uma
  coluna que ocupa a largura toda. Assim os cartões ficam legíveis no celular,
  sem a rolagem horizontal das sete colunas do desktop — mas os mesmos gestos:
  arrastar move (inclusive entre faixas/dias), alça inferior redimensiona,
  tocar no vazio cria no horário do dedo.
- `HOUR_HEIGHT` no variante `day` é 52 px (`DAY_HOUR_HEIGHT`) para o dia caber
  com pouca rolagem; o valor está espelhado em `--tb-hour-height` de
  `.time-blocking--day`.
- A folha é o container de rolagem (`data-week-layout="time-blocking"`), então a
  grade não tem rolagem dupla; abrir a folha posiciona a faixa do dia
  selecionado no topo.
- O cabeçalho da folha concentra a navegação: setas de semana (movem a data
  selecionada em ±7 dias), `Hoje`, o botão de formato, o calendário e fechar.
- Rotinas: a grade mobile usa o mesmo mapa do desktop (`useRoutineTimeBlocks`),
  com as prévias dos dias ainda sem ocorrência materializada e o horário atual
  do template nas ocorrências. Para isso o `useWeekNotes` do mobile carrega a
  janela "próximos" **e** a semana da data selecionada.

Arquivos: `layouts/mobile/WeekSheet.tsx`, `layouts/mobile/mobileSurfaceProps.ts`,
`layouts/mobile/MobileShell.tsx`, `features/mobile/store/*`,
`components/TimeBlockingView/TimeBlockingView.tsx`, `styles/mobile.css` e
`styles/time-blocking.css`. Testes: `tests/mobile-surface-props.test.js`,
`tests/feature-stores.test.js`, `tests/date-utils.test.js`.

## 6. Integração

- `CalendarView` mantém a visualização da semana em lista intacta e apenas
  escolhe entre `<CalendarWeekView>` e `<TimeBlockingView>`.
- `useAgendaController.handleWeekMoveNoteSchedule` centraliza a troca de dia:
  atualiza o cache semanal (`useWeekNotes.updateNoteScheduleOnDate`) e espelha no
  estado ao vivo quando o dia aberto está envolvido.
- `useWeekNotes.updateNoteScheduleOnDate`: remove da data de origem, insere na de
  destino, persiste (`remoteAdapter.updateSchedule` ou `localAdapter`) e mantém
  as duas visualizações sincronizadas.

## 6.1 Rotinas na grade

Rotinas também aparecem no Time blocking, com duas regras distintas:

| Origem do horário | Onde fica | Permanência |
|---|---|---|
| Menu de rotinas (campo "Horário") | `routines.frequency_config.startTime/endTime` | Vale para todas as ocorrências futuras; a ocorrência do dia é reconciliada por `syncRoutineTemplateNotes` |
| Tela de Time blocking (arrastar/redimensionar/agendar) | mesmo campo da rotina | Também permanente — o bloco é o template da rotina, não uma exceção do dia |
| Nota do dia sem horário (rotina sem horário) | `notes.start_time` só daquele dia | Só o dia; a rotina continua "Sem horário" |

- O campo de horário no menu é **opcional**: sem ele a rotina cai na régua
  "Sem horário" e pode ser agendada depois pela grade.
- `buildRoutineNotes` agenda a ocorrência quando a rotina tem horário; sem
  horário, a nota nasce sem bloco.
- Dias futuros ainda não têm ocorrência materializada (`routineOccurrencePolicy`
  só cria no dia corrente). `useRoutineTimeBlocks` projeta "prévias" com id
  sintético `routine-preview:<routineId>` (marcadas como `Rotina` e com borda
  tracejada na grade) para manter os blocos recorrentes visíveis na semana.
  A prévia é descartada quando a ocorrência real daquele dia existe.
- As prévias cobrem **toda a semana visível**, não só os dias futuros: dias
  passados que nunca foram abertos também não têm ocorrência materializada, e
  a grade deve mostrar a rotina igual. No dia corrente e nos passados que já
  têm nota, a ocorrência real ocupa o lugar da prévia.
- Ocorrências já existentes (dias passados, ou notas criadas antes do horário
  existir) recebem na leitura o horário atual do template por
  `applyRoutineScheduleToOccurrences`. A reconciliação de horário
  (`syncRoutineTemplateNotes`) continua restrita ao dia corrente; a grade não
  espera a nota ser reescrita para mostrar o bloco no lugar certo.
  `buildDayTimeBlocks` ignora o `routineId` das prévias ao decidir se uma
  ocorrência já foi materializada — sem isso a prévia se descartava sozinha.
- Editar/arrastar um bloco de rotina chama `onScheduleRoutine`, que grava no
  template da rotina (`updateRoutine`) — por isso o horário tem permanência.
- O diálogo do bloco de rotina esconde o campo de dia e não oferece excluir.
- O horário viaja no `frequency_config` (JSON já existente): nenhuma migração de
  banco é necessária. CSV de backup ganhou `routineStartTime`/`routineEndTime`
  (backups antigos continuam válidos).
- Testes: `tests/routines-time-blocking.test.js`.

## 7. Acessibilidade

- Cartões são `button` (foco visível, `aria-label` via `title`).
- Setas de navegação e alça têm `title`/`aria-label`.
- Pill de arraste usa `role="status"` + `aria-live="polite"`.
- `prefers-reduced-motion` desliga as transições da grade.
- Alvos de toque no mobile: 44 px no botão de novo bloco e 14 px de alça.

## 8. Fora de escopo

- Redimensionar um bloco de rotina criado pelo slot para uma exceção do dia: o
  horário continua sendo o da rotina (permanência nas próximas ocorrências).
- Sincronização de fuso por usuário (a régua mostra GMT-3, o observador padrão).
- Mudar o **dia** de uma rotina pela grade: a recorrência é definida no menu.
