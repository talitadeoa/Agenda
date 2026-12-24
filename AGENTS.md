# Agenda — instruções para agentes

Fonte única de instruções para agentes (OpenCode, Claude Code, Codex, Cursor etc.).
`CLAUDE.md` só importa este arquivo. Receitas detalhadas de mudança em
[docs/AGENT_RECIPES.md](docs/AGENT_RECIPES.md); versões sob demanda em
`.claude/skills/` (`add-feature-slice`, `add-supabase-table`, `add-mcp-tool`, `add-route`).

App pessoal de agenda (notas por dia, rotinas recorrentes, pendências/backlog,
páginas, time blocking, calendário lunar). React 19 + React Router 7,
Supabase, Tailwind 4 + CSS próprio, Capacitor (iOS/Android), deploy na Vercel.

Arquitetura em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md); receitas de mudança
em [docs/AGENT_RECIPES.md](docs/AGENT_RECIPES.md); avaliação do setup em
[docs/AGENT_EVALS.md](docs/AGENT_EVALS.md); UI em
[docs/DESIGN.md](docs/DESIGN.md); índice em
[docs/INDEX_DOCUMENTATION.md](docs/INDEX_DOCUMENTATION.md).

## Comandos

```bash
pnpm install --frozen-lockfile          # NÃO use --prod (o SDK do MCP é devDependency)
pnpm run dev            # http://localhost:5173 — sem .env roda em modo local (localStorage)
pnpm run validate       # gate completo: arch + docs + tipos + css + build + testes
pnpm run check:arch     # fronteiras entre camadas (~7 s, rode sempre)
pnpm run typecheck:fast # tipos com cache incremental (~12 s) — use no loop
pnpm run typecheck      # tipos sem cache — é o que o gate roda
pnpm test               # suíte completa (~3 min)
pnpm run test:parallel  # suíte completa em ~1 min (concorrência por arquivo)
pnpm run test:file --test tests/<arquivo>.test.js   # UM arquivo, ~5 s — use no loop
pnpm run docs:lint      # links, caminhos citados e índice de ADRs batem com o disco
```

Loop recomendado: `typecheck:fast` + `test:file` enquanto itera; `pnpm run validate`
uma vez antes de entregar. **`pnpm run validate` verde é o gate obrigatório.**

## Camadas e regras duras

```
app/api/       # ÚNICO lugar que importa @api/client (Supabase). Mapeia db row <-> domínio
app/core/      # auth, env, realtime (infra transversal)
app/features/  # <dominio>/{domain,store,hooks} — estado e ações por feature
app/routes/    # rota fina: orquestra e compõe, sem regra de negócio
app/layouts/   # shell desktop/mobile
app/components/# UI por área — sem store internals
app/shared/    # puro e reutilizável: NÃO importa api/core/features/layouts
```

`pnpm run check:arch` falha o PR se você violar isso. Regras que mais pegam:

- `@api/client` só em `app/api/`.
- `shared/` não importa `api`, `core`, `features`, `layouts`.
- `layouts/mobile` não importa `features/*/store/*` internals — use os barrels
  `@features/<dominio>`.
- Transição de superfície mobile passa por `interactionActions`; `mobileActions.setActiveSheet(...)`
  é bloqueado. Gestos ficam em `features/interaction/hooks`.

Ordem dos providers é validada em runtime: `app/features/providers/composition.ts`
(`FEATURE_PROVIDER_ORDER` + `FEATURE_PROVIDER_DEPENDENCIES`). Ao adicionar um
provider, atualize os dois e a ordem em `FeatureProviders.tsx`.

## Convenções

- **pt-BR** em UI, mensagens de commit e docs.
- **Cores**: sempre `var(--color-theme-*)` ou utilitários derivados. Hex/família
  Tailwind crua (`bg-red-600` só para ação destrutiva) é regressão de tema.
- **Mobile**: alvo de toque 44px, estado de superfície em atributo
  (`data-*`), nunca classe `.open`. `input`/`textarea` ≥16px (evita zoom no iOS).
- **Movimento**: 150–320ms e respeite `prefers-reduced-motion`.
- **Dados**: schema e migrações em `data/*.sql` (sem dados). Toda tabela nova
  entra com RLS `auth.uid() = user_id`. Tipos em `app/api/database.types.ts`.
- **Segredos**: nada de chave em código. `SUPABASE_SERVICE_ROLE_KEY` só é lida
  pelo MCP em Node — nunca no bundle. A `anon key` é pública por design.

## Armadilhas conhecidas

- `react-router.config.ts` tem **`ssr: false`** (SPA). Não escreva código de
  servidor assumindo SSR; loaders/actions rodam no cliente.
- Variáveis do Supabase usam nomes canônicos sem `VITE_`; o Vite as expõe via
  `envPrefix` em `vite.config.ts`. Leia env só por `app/core/config/env.ts`.
- Raiz `vite.config.ts` / `react-router.config.ts` são os que valem; cópias em
  `config/build/` e `config/deploy/` são documentação histórica (ver
  `config/README.md`). Não edite as cópias esperando efeito.
- O `.mcp.json` é lido do cwd do projeto. O servidor MCP é a ponte para os
  **dados** reais da agenda; use as ferramentas de arquivo para o código.
- Toda escrita no MCP exige `confirm: true`; `AGENDA_READ_ONLY=true` bloqueia.
- `docs/NEXT_STEPS.md` e `docs/REFACTORING_MAP.md` são fila de trabalho: escolha
  **um** item, não misture itens no mesmo commit.
- Docs normativos não carregam lista de divergências: corrija o doc ou automatize
  a regra em `scripts/check-arch.mjs` / teste. Prefira citar símbolos
  (`arquivo#Simbolo`) a números de linha, que rotacionam a cada commit.

## Testes

`node:test` via `tsx`, arquivos em `tests/*.test.js` importando `app/**` direto.
Não há teste de componente/e2e — a estratégia é extrair lógica para funções
puras em `domain/` e testá-las. Se precisar validar UI, rode `pnpm run dev` e
verifique o comportamento no app.

## Git

Commits pequenos, em pt-BR, imperativo (`fix(notes): ...`, `docs(readme): ...`).
Não commite `.env`, `backups/` nem dados locais. Antes de commitar: `pnpm run validate`.
