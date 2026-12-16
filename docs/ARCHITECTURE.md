# Arquitetura da Agenda

## Objetivo
Este documento descreve a arquitetura atual da Agenda apos a migracao do plano V3.

Metas principais da arquitetura:
- rota principal fina (orquestracao, sem regra de negocio)
- fronteiras claras entre camadas
- estado isolado por feature
- acesso de infraestrutura centralizado
- validacao automatica de regras arquiteturais

## Mapa Atual da Aplicacao

```txt
app/
├── api/
│   ├── auth.ts
│   ├── backlog.ts
│   ├── client.ts
│   ├── database.types.ts
│   ├── dayMood.ts
│   ├── lunar.ts
│   ├── lunations.ts
│   ├── metas.ts
│   ├── notes.ts
│   ├── pages.ts
│   ├── persistence.ts
│   ├── projects.ts
│   ├── realtime.ts
│   ├── routines.ts
│   ├── seasons.ts
│   ├── stats.ts
│   ├── sync.ts
│   ├── tags.ts
│   ├── themePrefs.ts
│   └── welcomeOnboarding.ts
├── core/
│   ├── auth/
│   │   └── AuthContext.tsx
│   ├── config/
│   │   └── env.ts
│   └── realtime/
│       └── useRealtimeChannel.ts
├── features/
│   ├── providers/
│   │   ├── FeatureProviders.tsx
│   │   ├── FeatureRuntime.tsx
│   │   ├── composition.ts
│   │   └── runtimeState.ts
│   ├── backlog/
│   ├── calendar/
│   ├── celebration/
│   ├── dayMood/
│   ├── interaction/
│   ├── lunations/
│   ├── metas/
│   ├── mobile/
│   ├── notes/
│   ├── notifications/
│   ├── pages/
│   ├── projects/
│   ├── routines/
│   ├── stats/
│   ├── tags/
│   └── settings/
│       ├── hooks/useTheme.ts
│       ├── hooks/useUiSettings.ts
│       ├── hooks/useDatabase.ts
│       ├── services/databaseTransfer.ts
│       ├── services/dataMaintenanceFlow.ts
│       └── store/(context + uiContext + dataMaintenanceContext + contracts)
├── layouts/
│   ├── desktop/
│   │   └── DesktopShell.tsx
│   └── mobile/
│       └── MobileShell.tsx (+ SurfaceHost, sheets/drawer)
├── routes/
│   ├── Agenda.tsx
│   ├── agenda-shell.tsx
│   ├── agenda/
│   │   ├── AgendaContent.tsx
│   │   ├── useAgendaEffects.ts
│   │   └── useTaskInteractions.ts
│   └── auth/*
├── components/
├── shared/
│   ├── constants/
│   ├── hooks/
│   ├── types/
│   ├── ui/
│   └── utils/
└── root.tsx
```

## Fluxo Principal da Agenda

1. `app/routes/Agenda.tsx` atua como rota fina.
2. O layout `app/routes/agenda-shell.tsx` compoe `FeatureProviders`; a rota delega para `app/routes/agenda/AgendaContent.tsx`.
3. `FeatureProviders` monta runtime e stores por responsabilidades (ordem em `composition.ts`):
   - `FeatureRuntimeProvider` (feedback + `refreshToken`)
   - `UiSettingsProvider` + `DayMoodProvider` + `MobileProvider`
   - `CalendarProvider`
   - subtree de dados refreshable (`RoutinesProvider` -> `MetasProvider` -> `BacklogProvider` -> `PagesProvider` -> `ProjectsProvider` -> `DataMaintenanceProvider`)
   - `NotesFeatureProvider` + `TagsProvider` + `CelebrationProvider`
4. `AgendaContent` conecta hooks publicos das features, monta props de visualizacao e escolhe shell desktop/mobile.
5. `app/layouts/desktop/DesktopShell.tsx` e `app/layouts/mobile/MobileShell.tsx` organizam a composicao visual de alto nivel.
6. Persistencia, auth e sync passam por `app/api/*`.

## Composicao de Providers e Runtime

- `app/features/providers/composition.ts` declara ordem/dependencias de providers e valida composicao em tempo de bootstrap.
- `FeatureRuntime` e estrito: `useFeatureRuntime()` fora do provider gera erro explicito.
- `refreshToken` remonta apenas o subtree de dados refreshable (nao toda arvore de providers).
- `settings` foi dividido em dois providers:
  - `UiSettingsProvider`: tema (slots claro/escuro, sincronizados em `profiles.theme_prefs`)/checkbox/menu/barOrientation/primaryView (a superficie e sempre Cristal)
  - `DataMaintenanceProvider`: export/import/clear + feedback + refresh
- `SettingsProvider` permanece como facade de compatibilidade para composicao, sem contexto agregado adicional.

## Projetos

- As tarefas de um projeto sao itens do `backlog` (`backlog.projectId`); o
  projeto (`projects`) organiza, o backlog carrega o estado e o dia recebe a
  tarefa pelo fluxo ja existente de "mover para notas".
- O progresso e **derivado** (`app/features/projects/domain/projectProgress.ts`)
  e nunca persistido. `useProjectSummaries()` devolve o resumo pronto por
  projeto (`ratio: null` quando nao ha tarefas) — contrato consumido pelo
  painel e por qualquer badge.
- `backlog.projectId`/`backlog.section` sao opcionais: pendencia solta continua
  identica.
- Agendar para hoje: a nota do dia leva `projectId` + `sourceId` (id da tarefa
  no backlog) via `scheduleProjectTaskForToday` em `useTaskInteractions.ts`; a
  tarefa permanece no projeto (nao sai do backlog) e nao duplica no mesmo dia.
- Ordem manual das tarefas em `backlog.order` (0..n-1 reatribuido por
  `buildProjectTaskReorder`); o arraste usa `useDragReorder` da feature
  `interaction`. Projetos usam `reorderProjects` do store.

## Camadas e Responsabilidades

### `app/routes`
- Orquestracao de tela e composicao de providers/layout.
- Sem acesso direto ao cliente de infraestrutura.
- Sem regra de negocio de dominio acoplada ao arquivo de rota principal.

### `app/features`
- Estado e acoes por dominio (store/reducer/selectors/context/hooks).
- Consumo da API por funcoes de `app/api/*`.
- Contrato publico por hooks (`useNotes`, `useBacklog`, `usePages`, etc.).

### `app/layouts`
- Estrutura visual macro por plataforma.
- Sem responsabilidade de persistencia.

### `app/components`
- Componentes de apresentacao e interacao visual.
- Reutilizados por layouts/agenda modules.

### `app/core`
- Infra transversal da aplicacao: auth, env, realtime.

### `app/api`
- Fronteira unica de infraestrutura remota.
- Cliente Supabase, mapeamentos dominio<->db, persistencia, sync.

### `app/shared`
- Codigo puro e reutilizavel (tipos, utils, hooks genericos e primitives de UI).
- Nao depende de infraestrutura da aplicacao.

## Politica Oficial para `@api/client`

Politica ativa: **Opcao A (somente API importa client)**.

Regra:
- `@api/client` e permitido apenas em `app/api/*`.
- `@api/client` e proibido em `features`, `components`, `routes`, `shared` e `core`.
- `core/realtime` consome realtime via funcoes publicas de `app/api/realtime.ts`.

## Regras Arquiteturais Automatizadas

`npm run check:arch` valida:
- `shared` nao importa `api`
- `shared` nao importa `core`
- `shared` nao importa `features`
- `shared` nao importa `layouts`
- `features` nao importa `@api/client`
- `components` nao importa `@api/client`
- `routes` nao importa `@api/client`
- `core` nao importa `@api/client`
- `features/mobile` nao importa internals de `@features/interaction/store`
- `layouts/mobile` nao importa internals `features/*/store/*`
- `mobileActions.setActiveSheet(...)` fica bloqueado (transicao de superficie via interaction)
- `context.tsx`, `MobileShell.tsx` e `PagesSheet.tsx` nao podem reintroduzir heuristica de gesto inline nos fluxos criticos

Arquivo de enforcement:
- `scripts/check-arch.mjs`

## Estrategia de Store por Feature

Padrao adotado por feature:
- `store/state.ts`
- `store/actions.ts`
- `store/reducer.ts`
- `store/selectors.ts`
- `store/context.tsx`
- `hooks/use<Feature>.ts` (API publica)

Excecao documentada (`settings`):
- `store/uiContext.tsx` para estado e preferencia de UI
- `store/dataMaintenanceContext.tsx` para operacoes de manutencao de dados
- `store/contracts.ts` para tipos compartilhados entre contexts/facade

Beneficios:
- isolamento de estado
- menor prop drilling
- fronteiras claras para refatoracao e testes
- superficie publica pequena e estavel

## Estrategia de UI Base

Base compartilhada:
- `app/shared/ui/*` para primitives reutilizaveis (`Button`, `Input`, `Textarea`, `Dialog`, `ConfirmDialog`, `SwipeToDeleteRow`).

Diretriz atual:
- evolucao incremental, sem big-bang.
- componentes de alto acoplamento ficam em `app/components` ate estabilizacao.
- primitives compartilhadas ficam em `shared/ui` para reuso entre desktop/mobile.

## Contratos Tipados e Persistencia

- Tipos de banco centralizados em `app/api/database.types.ts`.
- Cliente Supabase tipado em `app/api/client.ts`.
- Mapeamentos `db row <-> dominio` concentrados na camada API.

## Validacao e Qualidade

Comandos principais:

```bash
npm run check:arch
npm run typecheck
npm run build
npm test
npm run validate
```

`npm run validate` e o gate padrao local (arquitetura + docs + tipos + css +
build + testes).

## Refatoracao por Partes

O codebase foi dividido em fatias com inventario de divida por parte
(escopo, o que ja foi limpo e o que ainda da pra melhorar):

- [docs/REFACTORING_MAP.md](./REFACTORING_MAP.md) — inventario por fatia: escopo,
  o que ja foi limpo e o que ainda da pra melhorar
- [docs/NEXT_STEPS.md](./NEXT_STEPS.md) — fila priorizada (bugs, testes, ordem
  de ataque)
- [docs/adrs/](./adrs/) — decisoes arquiteturais (camadas, API client, stores, UI)

Rodadas de refatoracao devem seguir o mapa parte a parte, com
`npm run validate` como gate.

## Relacao com o Plano V3

O "plano V3" foi o plano interno de migracao que originou a arquitetura atual
(rota fina, stores por feature, API como fronteira unica). Ele nao vive mais
como documento separado: o resultado praticado esta nas secoes acima e o
inventario de divida remanescente esta em
[REFACTORING_MAP.md](./REFACTORING_MAP.md), com a fila priorizada em
[NEXT_STEPS.md](./NEXT_STEPS.md).

- Contexto operacional e fluxo de engenharia: [docs/COMMANDS.md](./COMMANDS.md)
- Decisoes que restringem a evolucao: [docs/adrs/](./adrs/)
