# Painel — central de organização diária

Status: v2 implementada (central diária interativa: rotinas, tarefas do dia,
pendências em duas colunas, calendário semanal, projetos ativos, saudação,
humor e páginas fixadas). Complementa [DESIGN.md](../DESIGN.md) (tokens) e
[ARCHITECTURE.md](../ARCHITECTURE.md) (camadas).

## 1. Problema

A agenda responde "o que fazer agora" por dia e Estatísticas responde "como
venho andando" no retroativo. Faltava a tela do **meio**: um espaço de trabalho
organizado para planejar e executar o dia sem sair do painel — com as rotinas,
as tarefas da data escolhida, as pendências e o contexto de projetos, humor e
páginas fixadas.

## 2. Decisões

| Decisão | Por quê |
|---|---|
| Rota top-level `/painel`, irmã de `/estatisticas` | Não é uma aba da agenda nem um modo de visualização. Destino de navegação, como Estatísticas. |
| Fora do `agenda-shell` (pilha de providers própria) | Evita acoplar o painel ao `AgendaContent`/controller. A pilha é a mesma ordem do `FeatureProviders`, incluindo `NotesFeatureProvider` com a data resolvida para hoje e `TagsProvider` para reutilizar edição com tags/backlog. |
| Consome **stores vivos**, não queries de banco | Tarefas, rotinas, pendências e projetos refletem os mesmos stores da agenda. |
| Data selecionada em estado local | O calendário semanal navega entre semanas e troca o dia sem recarregar a página. |
| Hoje usa `useNotes`; outros dias usam `useWeekNotes` | O overlay das notas vivas de hoje sobrescreveria escritas feitas só no cache semanal. Mutações de hoje vão para o store do dia; as das outras datas vão para o cache semanal (`addNoteOnDate`/`updateNoteOnDate`/`removeNoteOnDate`). |
| Tarefas editáveis inline | `TaggedEditableCell` + checkbox do tema preservam conclusão, edição, subtarefas e criação (Enter/adicionar) sem duplicar o editor. |
| Pendências incluem itens de projeto | O botão expande a área de tarefas horizontalmente; a nova coluna mostra o backlog em duas colunas, com chip do projeto (cor + nome). Itens de projeto são agendados no dia sem sair do projeto; itens soltos são movidos para o dia. |
| Projetos ativos derivados das notas do dia | Só projetos não arquivados com tarefas abertas agendadas para a data selecionada; recolhidos mostram progresso e seta para expandir as tarefas. |
| Humor preservado | Card compacto na coluna de contexto, mantendo `buildPanelMood` e os dados de 30 dias. |
| Progresso de projeto **derivado**, nunca persistido | Continua no domínio de projetos; o painel não cria segunda lista de tarefas. |
| Casca compartilhada com Estatísticas/Lunações | `StandaloneShell.tsx` unifica shell + providers das rotas top-level. |

## 3. Seções (v2)

| Área | Mostra | Fonte |
|---|---|---|
| **Rotinas** (topo da coluna esquerda) | rotinas previstas no dia selecionado, horário, subtarefas e conclusão rápida; dias sem ocorrência materializada aparecem como previsão | `useRoutines` + `useNotes`/`useWeekNotes` + `buildPanelRoutines` |
| **Tarefas do dia** (centro) | tarefas da data selecionada, abertas (#importante primeiro), concluídas recolhidas, subtarefas, edição inline, concluir, + Tarefa abaixo da última tarefa e seta diagonal para abrir o dia | `useWeekNotes`/`useNotes` + `buildPanelDayTasks` |
| **Pendências** (cartão recolhível abaixo das tarefas do dia) | lista única do backlog solto (concluir/editar/subtarefas/mover ou agendar para o dia selecionado) e **+ Tarefa** abaixo da última pendência | `useBacklog` + `useProjects` + `buildPanelPending` |
| **Saudação** (coluna direita) | bom dia/boa tarde/boa noite + nome + data de hoje | `useAuth` + `resolvePanelGreeting` |
| **Calendário semanal** | 7 dias, semana anterior/próxima, Hoje, destaque de hoje e do selecionado | `buildPanelWeekDays` + `shiftPanelWeek` |
| **Projetos ativos** | projetos não arquivados com tarefas abertas sem data ou agendadas para hoje (tarefas de outros dias e concluídas ficam de fora), nome/cor/área, barra de progresso e seta que expande/recolhe as tarefas | `useProjects` + notas do dia + `buildPanelActiveProjects` |
| **Humor** | emoji/nota de hoje e emoji mais frequente em 30 dias | `useDayMood` + `useDayMoodStats` + `buildPanelMood` |
| **Páginas fixadas** | links discretos no rodapé para páginas `pinned` | `usePages` + `selectPanelPinnedPages` |

## 4. Arquivos

```
app/routes/painel.tsx                  rota + pilha de providers do painel
app/routes/StandaloneShell.tsx         casca e providers das rotas top-level
app/routes/painel/PainelView.tsx       página, estado de data e orquestração
app/routes/painel/panelViewModel.ts    funções puras (testadas)
app/routes/painel/PanelSection.tsx     cabeçalho de seção reutilizável
app/routes/painel/PanelRoutines.tsx    lista compacta de rotinas
app/routes/painel/PanelDayTasks.tsx    seção de tarefas do dia
app/routes/painel/PanelTaskRow.tsx     linha de tarefa/subtarefa editável
app/routes/painel/PanelPending.tsx     Pendências em duas colunas
app/routes/painel/PanelGreeting.tsx    saudação dinâmica
app/routes/painel/PanelWeekCalendar.tsx calendário semanal
app/routes/painel/PanelActiveProjects.tsx projetos ativos da data
app/routes/painel/PanelMood.tsx        humor compacto
app/routes/painel/PanelPinnedPages.tsx links de páginas fixadas
app/shared/utils/dayProgress.ts        regra única do progresso
app/styles/painel.css                  estilos (tokens de tema)
```

Navegação: ícone na `VerticalNav` (desktop, sempre vertical), item no
`UserMenu` e home em qualquer largura (`resolveHomePath` devolve `/painel` no
desktop e no mobile). No mobile o painel usa a topbar com avatar (abre o
drawer), a pílula do dia selecionado (atalho para o dia na agenda) e o atalho
de páginas, que abre a `PagesSheet` padrão do dia (lista) em vez de navegar
para `/paginas`; páginas abertas a partir do painel carregam `returnTo` no
state para o voltar retornar ao painel. O drawer ganha o item **Hoje** para
voltar às notas do dia. Nenhum deles é `AgendaTab` — o painel é link.

## 5. Riscos e cuidados

1. **Hoje × outros dias**: mutações de hoje precisam passar pelo `useNotes`;
   gravar apenas no cache semanal não sobreviveria ao overlay das notas vivas.
2. **Nota vazia em foco**: adicionar tarefa/subtarefa cria uma nota vazia; o
   view-model mantém a nota do `focusedNoteId` visível para o editor receber
   foco.
3. **Carregamento parcial**: antes do primeiro fetch, listas mostram loading,
   não "0/0".
4. **Contrato de projetos**: o painel não sabe onde as tarefas de projeto
   moram; usa `notes.projectId`/`sourceId` e `useProjects` como contrato.
5. **Rotina histórica**: rotinas do dia usam ocorrências materializadas quando
   existem; em datas sem ocorrência, mostram a previsão sem permitir concluir.
6. **Expansão de Pendências**: usa grid animado com `data-pending-open` e
   `inert`/`aria-hidden` no fechado; respeita `prefers-reduced-motion`.

## 6. Faseamento

1. **Feito (v1)**: regra do dia + rota + casca + seções de leitura + testes.
2. **Feito (v2)**: central diária interativa com calendário semanal, tarefas
   editáveis, pendências em duas colunas, projetos ativos por dia, saudação,
   humor preservado e páginas fixadas.
3. **Planejado**: tendência de 7 dias (sparkline) com o mesmo predicado.
