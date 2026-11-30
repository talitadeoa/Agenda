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
│   ├── lunar.ts
│   ├── notes.ts
│   ├── pages.ts
│   ├── persistence.ts
│   ├── realtime.ts
│   ├── routines.ts
│   └── sync.ts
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
│   ├── mobile/
│   ├── notes/
│   ├── pages/
│   ├── routines/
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
│       └── MobileShell.tsx (+ sheets/drawer)
├── routes/
│   ├── Agenda.tsx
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
2. A rota compoe providers e delega para `app/routes/agenda/AgendaContent.tsx`.
3. `FeatureProviders` monta runtime e stores por responsabilidades:
   - `FeatureRuntimeProvider` (feedback + `refreshToken`)
   - `UiSettingsProvider` + `MobileProvider`
   - `CalendarProvider`
   - subtree de dados refreshable (`RoutinesProvider` -> `BacklogProvider` -> `PagesProvider` -> `DataMaintenanceProvider`)
   - `NotesProvider` + `CelebrationProvider`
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

`npm run validate` e o gate padrao local (arquitetura + tipos + build + testes).

## Refatoracao por Partes

O codebase foi dividido em fatias com inventario de divida por parte
(escopo, o que ja foi limpo e o que ainda da pra melhorar):

- [docs/REFACTORING_MAP.md](./REFACTORING_MAP.md) — inventario por fatia
- [docs/NEXT_STEPS.md](./NEXT_STEPS.md) — fila priorizada (bugs, testes, ordem
  de ataque)

Rodadas de refatoracao devem seguir o mapa parte a parte, com
`npm run validate` como gate.

## Relacao com o Plano V3

- Contexto operacional e fluxo de engenharia: `docs/COMMANDS.md`
