# Painel — visão geral do agora

Status: fase 1 implementada (rota, casca, seções de leitura e integração com
Projetos). Complementa [DESIGN.md](../DESIGN.md) (tokens) e
[ARCHITECTURE.md](../ARCHITECTURE.md) (camadas).

## 1. Problema

A agenda responde "o que fazer agora" por dia e Estatísticas responde "como
venho andando" no retroativo. Faltava a tela do **meio**: um retrato curto de
hoje + o que está em andamento nos projetos + as metas que valem agora + como
venho me sentindo. O pedido veio junto da criação de **projetos**, então o
painel precisa mostrar progresso de projeto sem inventar um segundo jeito de
contar.

## 2. Decisões

| Decisão | Por quê |
|---|---|
| Rota top-level `/painel`, irmã de `/estatisticas` | Não é uma aba da agenda nem um modo de visualização. Destino de navegação, como Estatísticas. |
| Fora do `agenda-shell` (pilha de providers própria) | Evita acoplar o painel ao `AgendaContent`/controller. A pilha é a mesma ordem do `FeatureProviders`, incluindo `NotesFeatureProvider` com a data resolvida para hoje. |
| Consome **stores vivos**, não queries de banco | Os números de hoje batem com a visão do dia por construção (mesmo `NotesProvider`, mesmo `getProgress`). |
| Somente leitura na v1 | Marcar, criar e reordenar continuam na agenda. O painel linka para lá. |
| Progresso de projeto **derivado**, nunca persistido | `useProjectSummaries()` calcula a partir do backlog. `ratio` é `null` sem tarefas — a tela mostra "—"/"Sem tarefas", nunca 100%. |
| Um único adaptador para o contrato de projetos | `createPanelProjects` em `panelViewModel.ts` é o único ponto que conhece o formato de `ProjectProgressSummary`. Se o contrato mudar, muda uma função. |
| Casca compartilhada com Estatísticas/Lunações | As três rotas eram cópias idênticas de shell + providers. Extraídas para `routes/StandaloneShell.tsx` no mesmo PR. |

## 3. Seções (v1)

| Seção | Mostra | Fonte |
|---|---|---|
| **Hoje** | tarefas `1/3`, rotinas `1/1`, pendências abertas; chips de humor e fase da lua | `useNotes`, `useBacklog`, `useDayMood`, `useMoonPhase` |
| **Projetos em andamento** | até 5 cards com área, barra e `n/m`; "+N" para o resto | `useProjectSummaries` via `createPanelProjects` |
| **Tarefas de hoje** | abertas (#importante primeiro), subtarefa como `1/2`, concluídas recolhidas | `useNotes` + `buildPanelTaskGroup` |
| **Metas ativas** | só `active && !isMetaExpired`, com prazo textual | `useMetas` + domínio de metas |
| **Humor** | emoji e nota de hoje; emoji mais frequente em 30 dias; última nota | `useDayMood` + `useDayMoodStats` |

Fora da v1: escrita, seletor de período, streak/score, gráfico novo, e tudo que
já vive em Estatísticas (nuvem de palavras, fases da lua, rotinas por dia).

## 4. Regra única de progresso (`shared/utils/dayProgress.ts`)

O dia tinha três recortes divergentes: `useNotes().getProgress`,
`selectNoteProgress` e o `isUserTask` das estatísticas. O painel seria a quarta
divergência. A regra foi extraída para um módulo puro:

- tarefa do dia = checkbox, de topo (sem `parentId`), sem `routineId`, com texto;
- subtarefa não soma com o pai;
- ocorrência de rotina nunca entra no progresso do dia;
- `ratio` é `null` quando não há tarefas.

Testes: `tests/day-progress.test.js` e `tests/panel-view-model.test.js`.

## 5. Arquivos

```
app/routes/painel.tsx              rota + pilha de providers do painel
app/routes/StandaloneShell.tsx     casca e providers das rotas top-level
app/routes/painel/PainelView.tsx   página e seções
app/routes/painel/PanelSection.tsx
app/routes/painel/PanelStatTiles.tsx
app/routes/painel/PanelTaskList.tsx
app/routes/painel/panelViewModel.ts  funções puras (testadas)
app/shared/utils/dayProgress.ts      regra única do progresso
app/styles/painel.css                estilos (tokens de tema)
```

Navegação: ícone na `VerticalNav`, aba no `Header`, item no `UserMenu`
(aparece no drawer mobile). Nenhum deles é `AgendaTab` — o painel é link.

## 6. Riscos e cuidados

1. **Abrir o painel materializa ocorrências de rotina de hoje** (o
   `NotesProvider` roda o mesmo efeito do dia). Ids determinísticos tornam a
   operação idempotente; é o preço da paridade com a visão do dia.
2. **Carregamento parcial**: antes do primeiro fetch, tiles mostram `—`, não
   `0/0`. Nenhum total é somado entre cartões.
3. **Contrato de projetos**: o painel não sabe onde as tarefas de projeto
   moram (`backlog.projectId` hoje, tabela própria talvez). Isso fica em
   `useProjectSummaries`.
4. **Rotina histórica**: "Rotinas" do painel usa as ocorrências materializadas
   no dia, não o recálculo retroativo das estatísticas.

## 7. Faseamento

1. **Feito**: regra do dia + rota + casca + seções + testes + casca compartilhada.
2. **Planejado**: tendência de 7 dias (sparkline) com o mesmo predicado.
3. **Depende de projetos**: "tarefas de hoje por projeto" quando a feature
   expuser essa leitura.
