# ADR-003: Feature Store Strategy

- Status: Accepted
- Date: 2026-02-21

## Context
A rota de agenda concentrava estado e handlers demais, com prop drilling e alto acoplamento entre dominios.

## Decision
Padronizar estado por feature com estrutura:
- `store/state.ts`
- `store/actions.ts`
- `store/reducer.ts`
- `store/selectors.ts`
- `store/context.tsx`
- `hooks/use<Feature>.ts` como API publica

Composicao central de providers em `app/features/providers/FeatureProviders.tsx`.

## Consequences
- Isolamento de estado por dominio
- API publica minima por feature
- Melhor testabilidade (reducers/selectors/adapters)
- Menor acoplamento da rota principal

## Update (2026-02-25)
- `settings` evoluiu para dois contexts especializados:
  - `UiSettingsProvider` (estado de UI)
  - `DataMaintenanceProvider` (import/export/clear + feedback + refresh)
- Tipos compartilhados de `settings` foram centralizados em `store/contracts.ts`.
- A facade `SettingsProvider` foi mantida para composicao, mas sem `useSettingsContext` agregado.
