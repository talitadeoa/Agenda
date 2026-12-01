# Semana mobile: foco no agora, dias livres recolhidos e alvos de toque de 44px

Escrito contra: `ff7674d` (2026-11-30)

Escopo: a folha da semana no **mobile** (`data-mobile-surface="week"`), nos dois
formatos (`time-blocking` e `list`). O desktop não muda.

Relacionados:

- [DESIGN.md](../DESIGN.md) §6.5 (alvos de toque), §7 (semana no mobile), §8
- [2026-11-27-time-blocking-design.md](./2026-11-27-time-blocking-design.md) §5.2

## 1. Motivo

Três problemas verificáveis na mesma tela, todos no caminho de abrir a semana e
tocar em algo:

1. **Alvos de toque abaixo do mínimo documentado.** `DESIGN.md` §6.5 exige 44×44
   para qualquer alvo real no mobile (as únicas exceções citadas são alvos
   decorativos e `.mobile-date-pill` em telas ≤360px). O cabeçalho da folha e as
   ações de cada dia ficaram em 26–40px.
2. **A folha abre em 06:00, não em “agora”.** Ao abrir a semana, a rolagem é
   posicionada no topo da faixa do dia selecionado — o usuário de hoje começa a
   leitura 8–14 horas antes do presente.
3. **Rolagem de ~6.400px para ler a semana.** Cada faixa de dia mede a janela
   inteira (06:00–23:00, `DEFAULT_START_MINUTES`/`DEFAULT_END_MINUTES`) a 52px por
   hora (`DAY_HOUR_HEIGHT`, espelhado em `.time-blocking--day`):
   `17h × 52px ≈ 884px` por faixa, sete faixas. Dias sem nada agendado custam o
   mesmo que dias cheios e o cabeçalho do dia desaparece assim que se rola a
   faixa.

A correção de (1) não cabe sozinha: com quatro ações a 44px mais as setas, o
cabeçalho estoura 360px de largura. Por isso o pacote inclui a redução de um
controle (o botão “Hoje” textual).

## 2. Decisões

### 2.1 Alvos de toque

| Elemento | Hoje | Depois |
|---|---|---|
| `.mobile-week-sheet-actions .mobile-topbar-icon` | 40×40 (36×36 em ≤360px) | 44×44 |
| `.mobile-week-sheet .mobile-calendar-today` | 40px de altura | removido do cabeçalho (ver 2.2) |
| `.mobile-week-nav` (setas de semana) | 32×32 | 44×44 |
| `.mobile-week-add` / `-go` / `-backlog` | 30×30 (26×26 compacto) | 44×44 |
| `.time-blocking--day .time-blocking-column-add` | 22×22 | 44×44 |
| `.time-blocking-day-band-title` | altura do texto (~26px) | ≥44px |

Ícones não crescem junto: o alvo cresce, o glifo continua 14–18px. O aumento é de
área tocável, não de peso visual.

### 2.2 Cabeçalho com menos controles

O botão textual “Hoje” sai da barra de ações e vira **estado do título**: quando
a semana exibida não é a da data selecionada em “hoje”, o `<h3>` vira um botão
(`data-today-affordance="true"`) com a marca de acento e `aria-label="Ir para
hoje"`; tocar nele dispara o mesmo `onGoToToday`.

Resultado em 360px (sem safe areas): setas 2×44 + título (~80) + três ícones 3×44
+ folgas ≈ 315px dentro dos 328px úteis. Sem esse corte o cabeçalho não fecha.

### 2.3 Foco ao abrir a semana

O dono da rolagem é o próprio `TimeBlockingView` (`.time-blocking-scroll--day`).
A regra de posicionamento passa a viver nele, como função pura testável, e o
efeito duplicado em `WeekSheet.tsx` é removido.

Política (só `variant="day"`):

- **Dia é hoje e o horário atual está na janela:** posiciona a linha “agora” a
  ~45% da altura visível (contexto acima e abaixo).
- **Dia é hoje, fora da janela:** alinha o primeiro bloco agendado; sem blocos,
  duas horas antes do fim da janela.
- **Outro dia:** alinha o topo da faixa e, se houver blocos, o primeiro bloco com
  ~24px de respiro.
- Roda **uma vez por** (data selecionada + semana + abertura da folha). Não
  reposiciona quando o usuário rola, cria ou arrasta.
- Rolagem instantânea (`scrollTop` atribuído), nunca `behavior: "smooth"` — vale
  também para `prefers-reduced-motion`.

### 2.4 Dias livres recolhidos

No `variant="day"`, a faixa de um dia **sem blocos** deixa de desenhar a grade de
17 horas: mostra apenas o cabeçalho e uma linha de estado com a ação de criar no
horário do primeiro slot livre.

- Fica expandido: **hoje**, o **dia selecionado** e **qualquer dia com blocos**.
- Fica recolhido: dia sem blocos, não selecionado e que não é hoje.
- Recolher **não** remove o dia da resolução de arraste: o elemento da faixa
  continua registrado em `columnsRef` (alvo de drop = cabeçalho da faixa), para
  que arrastar um bloco para um dia recolhido continue funcionando.
- Sem toggle novo de preferência: a expansão é derivada do conteúdo.

Efeito esperado no caso comum (hoje com 2 blocos, mais 1 dia com bloco, 5 dias
livres): ~7.000px → ~2.000px de conteúdo.

### 2.5 Cabeçalho de faixa fixo

`.time-blocking-day-band-header` passa a `position: sticky; top: 0`. Para isso a
faixa troca `overflow: hidden` por `overflow: clip` (o `clip` recorta no
`border-radius` sem criar um scrollport, que é o que anula o `sticky`).

## 3. Reuso

- Tokens e utilitários existentes: `--color-theme-accent-primary`,
  `--color-theme-surface-muted`, `--tb-line`, `--tb-line-strong`, `--mobile-safe-*`.
- Primitivas: `ResizeDivider`, `NoteBlockComponent`, `CollapsibleNoteList` já
  usados — nada novo é criado.
- Utilitários puros: `minutesToPixels`, `resolveTimeWindow`,
  `buildWeekTimeBlocks`, `parseDateFromURL`, `formatDateForURL`.
- Exemplar de foco/rolagem programática: o efeito atual em
  `WeekSheet.tsx` (linhas 246-261), que será movido, não reescrito.
- Exemplar de estado “hoje” no cabeçalho: `.time-blocking-day-band.is-today`
  e `.mobile-week-day.is-today`.
- Exemplar de função pura + teste: `app/shared/utils/timeBlocking.ts` +
  `tests/time-blocking.test.js`.

Nenhuma primitiva nova. Nenhum token novo: se faltar medida de alvo, ela é
`44px` literal (mesma decisão já registrada em §6.5), não um token.

## 4. Mudanças

### 4.1 `app/shared/utils/timeBlocking.ts`

- **Novo:** `resolveDayFocusScroll({ blockStartMins, nowMinutes, isToday, viewportHeight, bandTop, hourHeight, windowStartMin })` → `number` (o `scrollTop`
  alvo, nunca negativo).
  - `blockStartMins` já ordenado; `bandTop` é o `offsetTop` da faixa dentro do
    scroller.
  - Regras de 2.3 em código puro (sem DOM, sem `Date`).
- **Preservar:** assinaturas atuais (`resolveTimeWindow`, `minutesToPixels`,
  `resolveSlotRangeFromOffset`, …) intactas.
- **Verificar:** teste novo em `tests/time-blocking.test.js` cobrindo os três
  ramos e o caso “janela menor que a viewport” (nunca negativo).

### 4.2 `app/components/TimeBlockingView/TimeBlockingView.tsx`

- **Novo** efeito de foco (somente `isDayVariant`): mede `scrollRef` e a faixa
  `[data-date="<selectedDateStr>"]`, chama `resolveDayFocusScroll` e atribui
  `scrollRef.current.scrollTop`. Guarda a chave já aplicada em `useRef` para não
  repetir.
- **Novo** cálculo de faixas expandidas (2.4) e render condicional da grade;
  faixa recolhida renderiza `.time-blocking-day-band-collapsed` com o resumo
  (`"livre"`, já usado hoje no cabeçalho da faixa) e o botão
  `.time-blocking-day-band-collapsed-action` (“Criar bloco”) que chama
  `openCreateDialog(dateStr)`.
- **Mantém** no cabeçalho da faixa o `+` (`.time-blocking-column-add`) — que em
  2.1 cresce para 44px — apenas nas faixas expandidas, para não duplicar a ação
  de criar com a linha recolhida.
- **Manter** `columnsRef.current[dayIndex]` preenchido também na faixa recolhida
  (aponta para o elemento da faixa), para `resolvePointerDate` continuar
  resolvendo o dia durante o arraste.
- **Preservar:** arraste/redimensionamento com snap de 15 min, swipe horizontal
  entre dias, régua “Sem horário”, rodapé/legenda, `variant="week"` intocado.
- **Verificar:** arrastar um bloco sobre uma faixa recolhida move para aquele dia
  no horário correspondente à posição vertical do dedo.

### 4.3 `app/layouts/mobile/WeekSheet.tsx`

- **Remove** o efeito que posiciona `.time-blocking-scroll` (passa a ser de
  `TimeBlockingView`), incluindo o `weekBodyRef`.
- **Muda** o cabeçalho: `Hoje` sai de `.mobile-week-sheet-actions`; o `<h3>` vira
  `<button>` quando `data-today-affordance` é verdadeiro, mantendo `onGoToToday`.
- **Muda** (grade): `showToolbar={true}` e `onSwitchToList` passam a ser enviados
  ao `TimeBlockingView`. Hoje `showToolbar={false}` esconde também a barra de
  ações dela, onde vivem o `+` de criar bloco (`time-blocking-add-btn`), a troca
  Lista/Time blocking e a seta de semana — na variante `day` nada disso chega a
  ser renderizado. Com a toolbar visível, `isDayVariant` já suprime as setas de
  semana duplicadas e o texto do botão (vira só o `+` de 44px, com
  `time-blocking-add-btn--compact`).
- **Preserva:** `mobileWeekLayout` como fonte do formato; o botão de formato do
  cabeçalho continua alternando o layout. A duplicação de controle entre
  cabeçalho e toolbar é aceita nesta entrega para não perder o `+` (registrar em
  §8 como dívida de consolidação).
- **Preserva:** setas de semana no cabeçalho, botão de formato, calendário,
  fechar, e todo o layout `list` (onde `Hoje` continua disponível, agora no
  título).
- **Verificar:** em 320px e 360px o cabeçalho não quebra nem corta título.

### 4.4 `app/styles/mobile.css`

- Ajustar os seis alvos da tabela 2.1 para 44×44; remover o encolhimento para
  36px dentro de `@media (max-width: 360px)` (`mobile.css:290-294`) e o de 40px
  em `:706-710`.
- `.mobile-week-day-actions` com `gap: 0` (os alvos de 44 já se separam).
- Estilo do título clicável (`[data-today-affordance="true"]`): cor de acento,
  `min-height: 44px`, `border-radius`, `active` com `scale(0.96)`.
- **Preservar:** a regra que força 16px em `input`/`textarea`/`contenteditable`
  (evita zoom do iOS) e o bloco `prefers-reduced-motion` existente — ao qual
  entram `.mobile-week-sheet` e `.mobile-calendar-sheet` (achado 2 do
  diagnóstico: ambas têm `transition: transform 220ms` e ficaram fora do bloco).

### 4.5 `app/styles/time-blocking.css`

- `.time-blocking-day-band`: `overflow: hidden` → `overflow: clip`; comentar o
  motivo (sticky).
- `.time-blocking-day-band-header`: `position: sticky; top: 0; z-index: 4`.
- `.time-blocking-day-band-collapsed`, `.time-blocking-day-band-collapsed-action`,
  `.time-blocking-day-band-collapsed-hint` (ver 4.2).
- `.time-blocking--day .time-blocking-toolbar`: `flex-wrap: nowrap` e
  `justify-content: flex-end`, já que sem `CalendarView` o único filho é a barra
  de ações; `.time-blocking--day .time-blocking-toolbar-actions` com
  `flex-wrap: nowrap`.
- `.time-blocking--day .time-blocking-column-add`: 44×44, glifo 12px, `top: 0`,
  centralizado na primeira hora.
- `.time-blocking-day-band-title`: `min-height: 44px`, `align-items: center`.
- **Preservar:** `--tb-hour-height: 52px` e `--tb-gutter-width: 42px` do
  `.time-blocking--day` (espelham `DAY_HOUR_HEIGHT`/gutter no componente).

### 4.6 `docs/DESIGN.md` e `docs/plans/2026-11-27-time-blocking-design.md`

- §7 “Semana no mobile”: descrever o cabeçalho sem botão “Hoje” (título é o
  atalho), o foco inicial por regra e o recolhimento de dias livres.
- §6.5: nada a mudar (a exigência de 44px já existe) — apenas confirmar no PR que
  a tabela 2.1 foi cumprida.
- Plano de time blocking §5.2: atualizar a tabela de ações (linha “Hoje”) e
  acrescentar o subtítulo de foco/recolhimento.

## 5. Escopo

- **Herda:** folha da semana mobile nos dois formatos; grade `variant="day"`.
- **Verificar sem alterar:** desktop `variant="week"` (mesmo componente),
  `MobileShell`/`SurfaceHost` (props inalteradas), `CalendarView` desktop
  (nada muda), folha do calendário mobile (só recebe a regra de
  `prefers-reduced-motion`).
- **Exclui:** metas no mobile, sincronização de rolagem das colunas do desktop,
  troca do `transform: scale(1.03)` do desktop, copy dos estados vazios, fuso
  `GMT-3` hardcoded, migração do `GMT-3`/teclado do desktop. Ficam para planos
  próprios.

## 6. Validação

- **Produto:** abrir o app no celular (ou 390×844 no DevTools), tocar na data.
  A grade abre com a linha “agora” visível; dias livres aparecem como linhas de
  “livre”; criar um bloco num dia recolhido funciona; arrastar um bloco para um
  dia recolhido funciona.
- **Interface:** 320×568, 360×740, 390×844, 430×932; temas claro (`paper`) e
  escuro (`midnight`); `time-blocking` e `list`; semana atual, semana futura,
  semana passada; dia com 0, 1 e 6 blocos; “Sem horário” com 1 e com 8 itens;
  `prefers-reduced-motion: reduce` ligado (nenhuma transição de folha, nenhum
  scroll suave); teclado externo/Tab percorrendo o cabeçalho da folha.
- **Sistema:** nenhum token, classe ou primitiva nova além das listadas em §3;
  `data-mobile-surface` continua sendo a única fonte de visibilidade; nenhum
  `.open`.
- **Repositório:** `npm run check:arch` → ok; `npm run typecheck` → ok;
  `npm run css:check` → ok (sem novos `!important`/leaks);
  `npm run build` → ok; `npm test` → ok, incluindo o teste novo de
  `resolveDayFocusScroll`.

## 7. Condições de parada

- Parar se `overflow: clip` não for suportado no Safari alvo do Capacitor iOS
  (nesse caso: manter `overflow: hidden`, adiar 2.5 e registrar o motivo).
- Parar se o cabeçalho em 320px ainda estourar depois de tirar o “Hoje” — a
  saída passa a ser decisão de produto (qual controle sai), não mais CSS.
- Parar se recolher faixas quebrar a resolução de drop entre dias
  (`resolvePointerDate`): nesse caso a faixa recolhida precisa de uma área de
  drop explícita antes de seguir.
- Parar se algum teste de contrato de CSS (`css-contracts`, `css-audit-contract`)
  exigir mudança de expectativa — o diff do teste entra na revisão, não é
  manutenção silenciosa.

## 8. Documentação de design (após aceite)

- Registrar em `docs/DESIGN.md` §7: “o título da semana é o atalho de hoje; a
  grade mobile abre no horário atual; dias sem blocos nascem recolhidos”.
- Registrar em `docs/DESIGN.md` §10 (dívida conhecida): “a folha da semana e a
  toolbar do `TimeBlockingView` têm controles sobrepostos (formato e criação
  aparecem nos dois lugares); consolidar numa única barra”.
- Registrar em `docs/plans/2026-11-27-time-blocking-design.md` §5.2: tabela de
  ações atualizada + nota de foco/recolhimento e da toolbar visível na folha.
- Não alterar `docs/CSS_AUDIT_BASELINE.json` neste PR (o diff esperado de CSS é
  pequeno; regenerar quando o número de linhas mudar de forma relevante).
