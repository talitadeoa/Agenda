# Design: Rotas de Paginas e Refactor de Navegacao
<!-- docs-lint: allow-missing-paths: plano historico; cita arquivos de outro estado do repo. -->

Data: 2026-02-25

## Contexto
O app possui quatro entidades principais: notas, calendario, backlog/pendencias e paginas.
A navegacao de paginas era dirigida por estado local (`activeTab`) dentro de `AgendaContent`, sem deep-link por URL.

## Objetivo
Introduzir rotas dedicadas para paginas com URL tecnica:
- `/paginas`
- `/paginas/:pageId`

E reduzir acoplamento da orquestracao de tela para facilitar evolucao e testes.

## Abordagem escolhida
Opcao 2 (intermediaria):
1. Navegacao orientada por rota para alternancia calendario/paginas.
2. Separacao de rota em container compartilhado (`AgendaRouteContainer`) e entradas especificas.
3. Normalizacao do contrato de selecao de pagina para `string | null`.
4. Extracao de utilitarios puros de navegacao para testes e reuso.

## Decisoes tecnicas
- `app/routes.ts` passa a ter `paginas` e `paginas/:pageId` como rotas estaticas explicitas.
- `AgendaContent` deixa de manter `activeTab` local e recebe `activeTab` como prop da rota.
- Mudanca de tab agora chama `navigate(...)` usando utilitarios de rota (`getPathForTab`).
- Selecao de pagina passa por `handleSelectPage`, que sempre atualiza URL para `/paginas` ou `/paginas/:pageId`.
- Exclusao de pagina na rota detalhe retorna para `/paginas`.
- Mobile shell deixa de decidir aba localmente ao selecionar pagina e passa a delegar para callback orientada por rota.

## Qualidade e seguranca
- TDD para modulo de navegacao (`tests/agenda-navigation.test.js`).
- Verificacoes executadas:
  - `npm test`
  - `npm run typecheck`
  - `npm run check:arch`

## Impacto esperado
- URLs de paginas compartilhaveis e previsiveis.
- Menor acoplamento entre estado de UI e roteamento.
- Contratos de selecao de pagina mais claros (`null` explicito em vez de string vazia).
- Base pronta para evolucao futura por modulo de rota (calendar/pages).

## Iteracao 2 (clean code)
- Extracao da logica de roteamento para `app/routes/agenda/useAgendaRouting.ts`.
- Regras de sincronizacao/redirect de paginas movidas para funcoes puras em `navigation.ts` e cobertas por teste.
- Tipagem forte de tabs com `AgendaTab` (`"calendar" | "pages"`) aplicada em componentes/layouts principais.

## Iteracao 3 (clean code)
- Extracao de regras de layout/superficie para funcoes puras em `app/routes/agenda/layout.ts`.
- Cobertura de regras de layout em `tests/agenda-layout.test.js`.
- Extracao da composicao de shell para `app/routes/agenda/AgendaWorkspace.tsx`, reduzindo ruido no `AgendaContent`.

## Iteracao 4 (clean code)
- Extracao de factories de props para `app/routes/agenda/viewProps.ts`:
  - `createSharedNavProps`
  - `createCalendarViewBaseProps`
  - `createPagesViewBaseProps`
  - `createMobilePagesViewProps`
- Cobertura das factories em `tests/agenda-view-props.test.js`.
- `AgendaContent` passa a consumir as factories em vez de montar objetos inline.

## Iteracao 5 (clean code)
- Extracao de factories de workspace para `app/routes/agenda/workspaceProps.ts`:
  - `createDesktopWorkspaceProps`
  - `createMobileWorkspaceProps`
- Cobertura em `tests/agenda-workspace-props.test.js`.
- `AgendaContent` passa a delegar montagem de `desktopWorkspaceProps` e `mobileWorkspaceProps`.

## Iteracao 6 (clean code)
- Extracao da montagem dos blocos de painel para `app/routes/agenda/agendaPanels.ts` (orquestracao pura).
- Extracao dos renderizadores JSX para `app/routes/agenda/agendaPanelRenderers.tsx`.
- Cobertura em `tests/agenda-panels.test.js`.
- `AgendaContent` deixa de declarar inline os blocos JSX `calendarContent`, `notesContent` e `backlogList`.
