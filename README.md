# Agenda

Aplicação web + mobile (PWA/Capacitor) para organizar o dia: notas por dia,
rotinas recorrentes, backlog, metas, páginas, time blocking e calendário lunar,
com sincronização em Supabase e uso offline.

> Dados de exemplo e credenciais **não** ficam no repositório. Tudo o que é
> local (`.env`, backups, dumps) está no `.gitignore`.

## Stack

| Camada | Tecnologia |
|---|---|
| App | React 19 + React Router 7 (SSR), TypeScript |
| Estilo | Tailwind CSS 4 + CSS modular por componente |
| Dados/auth | Supabase (Postgres + RLS + Auth + Realtime) |
| Mobile | Capacitor 6 (iOS/Android) |
| Build/deploy | Vite, Vercel, GitHub Actions |
| Qualidade | `tsc`, testes com `node:test` + `tsx`, Stylelint, checagem de fronteiras de arquitetura |

## Como rodar

```bash
npm ci                      # o SDK do MCP é devDependency: não use --omit=dev
cp config/env/.env.example .env   # preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev                 # http://localhost:5173
```

Scripts úteis:

```bash
npm run validate   # arquitetura + tipos + css + build + testes
npm test           # 600+ testes de unidade e contrato
npm run check:arch # fronteiras entre camadas (ADRs)
```

## Arquitetura

Organização por feature, com camadas explícitas e regras verificadas por CI
(`scripts/check-arch.mjs`):

```
app/
  core/       # config de ambiente, auth, realtime
  features/   # notes, routines, backlog, metas, pages, calendar, settings...
  components/ # UI compartilhada
  routes/     # rotas React Router (loaders/actions + views)
  styles/     # tokens, temas e CSS por área
data/         # schema e migrações SQL (sem dados)
docs/         # arquitetura, ADRs, design system, segurança, runbooks
scripts/      # ferramentas de dev, auditoria de CSS e servidor MCP
tests/        # testes por comportamento
```

Detalhes em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md),
[docs/adrs/](docs/adrs/) e [docs/DESIGN.md](docs/DESIGN.md).

## Segurança

- Sessão e dados protegidos por Row Level Security (`auth.uid() = user_id`).
- Headers de segurança (CSP, HSTS, X-Frame-Options) em `vercel.json`.
- Nenhum segredo versionado; varredura automática de histórico com Gitleaks no CI.
- Política e runbooks em [docs/SECURITY.md](docs/SECURITY.md) e
  [docs/INCIDENT_RESPONSE.md](docs/INCIDENT_RESPONSE.md).

## MCP (opcional, para agentes)

Há um servidor MCP local que expõe os dados da Agenda para agentes (Claude Code,
OpenCode, pi). Ele usa `SUPABASE_SERVICE_ROLE_KEY` do `.env` local — nunca
versionado — e toda escrita exige `confirm: true`.

```bash
npm run mcp:check   # smoke test de leitura
npm run mcp         # sobe o servidor em stdio
```

Setup completo em [docs/MCP.md](docs/MCP.md) (o `.mcp.json` é gitignored).

## Deploy

Push em `main`/`master` roda CI (arquitetura, tipos, testes, build) e publica na
Vercel via GitHub Actions. Um push em PR gera preview.

## Identidade visual

A capa de compartilhamento (`public/og-image.png`, 1200x630) é gerada a partir
do tema do próprio app — sem banco de imagem:

```bash
node scripts/generate-og-image.mjs   # usa Chrome/Chromium/Brave headless
```

## Licença

[PolyForm Noncommercial 1.0.0](LICENSE).
