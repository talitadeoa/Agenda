---
name: add-feature-slice
description: Use ao criar uma nova feature (store/domain/hooks) em app/features, registrar providers e persistência local. Segue a receita 1 de docs/AGENT_RECIPES.md.
---

# Adicionar feature slice

Receita completa: `docs/AGENT_RECIPES.md` seção 1. Modelos reais: `app/features/dayMood` e `app/features/notes` (NÃO copie `metas`/`routines`, que usam `useState` no provider).

## Criar, nesta ordem (sob `app/features/<nova>/`)

1. `domain/<regra>.ts` — regras puras testáveis.
2. `store/state.ts` — interface do estado.
3. `store/actions.ts` — ações.
4. `store/reducer.ts` — reducer puro.
5. `store/selectors.ts` — seletores.
6. `store/context.tsx` — provider (use `useMemo` no value).
7. `store/index.ts` — barrel do store.
8. `hooks/use<Nova>.ts` — reexport de 1 linha.
9. `index.ts` — barrel público.

## Editar

- `app/features/index.ts` — reexportar hook + provider.
- `app/features/providers/composition.ts` — `FEATURE_PROVIDER_ORDER` e `FEATURE_PROVIDER_DEPENDENCIES`.
- `app/features/providers/FeatureProviders.tsx` — montar o componente na árvore (`UiFeatureProviders`, `RefreshableDomainDataProviders` ou `AgendaFeatureProviders`).
- Se persistir local: `app/shared/utils/localStorageSync.ts` (`STORAGE_KEYS`) e `app/api/sync.ts` (`syncLocalDataToSupabase`).
- Se precisar de feedback/refresh: `useFeatureRuntime()` só funciona dentro do `FeatureRuntimeProvider`.

## Armadilhas

- `check:arch` valida a estrutura do `store/` (allowlist para exceções) e proíbe `@api/client` em features — use `@api/<entidade>`.
- `tests/feature-providers-composition.test.js` falha se um provider declarado não estiver montado em `FeatureProviders.tsx`.
- Logoff/login: `useIdentityReset` antes de `useAuthGatedInit` + `useLocalFallbackSync` para não duplicar dados.
- `metas`/`routines` têm `actions/reducer/selectors` legados não usados pelo provider.
- Rota top-level (estatísticas/lunações/painel) não monta `FeatureProviders`: veja `StandaloneShell.tsx` / `app/routes/painel.tsx`.

## Verificar

```bash
npm run check:arch
npm run typecheck:fast
npm run test:file -- --test tests/feature-providers-composition.test.js
npm run test:file -- --test tests/feature-stores.test.js
```

No fim: `npm run validate`.
