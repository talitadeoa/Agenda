---
name: add-route
description: Use ao criar ou alterar rota no React Router (app/routes.ts, arquivo de rota fino, view, navegação). Segue a receita 4 de docs/AGENT_RECIPES.md.
---

# Adicionar rota

Receita completa: `docs/AGENT_RECIPES.md` seção 4. O app é SPA (`ssr: false` em `react-router.config.ts`) — loaders/actions rodam no cliente.

## Ordem

1. `app/routes.ts` — dentro de `layout("routes/agenda-shell.tsx", [...])` se a rota precisa dos providers da agenda; ou no topo com providers próprios (`estatisticas`, `lunacoes`, `painel`). Catch-all `*` por último.
2. `app/routes/<nome>.tsx` — `meta()` + default fino. Modelos: `pages.tsx`, `page-detail.tsx` (params), `home.tsx` (redirect com `clientLoader`), `StandaloneShell.tsx` (rotas top-level).
3. View em `app/routes/agenda/AgendaContent.tsx` (`activeTab: "calendar" | "pages" | "projects"`) ou `app/components/<X>View/` se standalone (`StatisticsView`, `LunationsView`, `PainelView`).
4. Navegação em `app/routes/agenda/navigation.ts` (testes em `tests/navigation.test.js`).

## Regras

- Rota top-level (`app/routes/*.tsx`) é fina: `check:arch` proíbe `@api/*`, `fetch(` e `localStorage` nesses arquivos. Regra de negócio vai para `features/<x>/domain` ou `app/routes/agenda/application/`.
- `@api/client` é proibido em rotas.
- Rota fora do layout não tem `FeatureProviders`: use `StandaloneFeatureProviders` (`app/routes/StandaloneShell.tsx`) e, se precisar de stores de dados, monte como `app/routes/painel.tsx#PainelRoute`.
- Caminhos em `routes.ts` são relativos a `app/` (`routes/pages.tsx`).
- `./+types/<rota>` só existe após o typegen (`pnpm run typecheck`).
- Contrato de shell: `tests/auto-hide-bar.test.js` exige as duas `AutoHideBar` no `StandaloneShell.tsx` e que `estatisticas.tsx`, `lunacoes.tsx` e `painel.tsx` usem `StandaloneShell`.
- Celebration pertence só à rota do dia (`app/routes/Agenda.tsx`).

## Verificar

```bash
pnpm run typecheck:fast
pnpm run check:arch
pnpm run test:file --test tests/navigation.test.js
```

No fim: `pnpm run validate`.
