# Configuração

## Fonte da verdade: a raiz do repo

O Vite, o React Router, o Capacitor e a Vercel leem os configs **na raiz**.
Uma cópia em `config/` não tem efeito nenhum e engana quem (pessoa ou agente)
for editar o arquivo errado.

| Arquivo canônico (raiz) | Quem lê |
|---|---|
| `vite.config.ts` | Vite dev/build |
| `react-router.config.ts` | React Router build (`ssr: false`) |
| `vercel.json` | Vercel (headers, build) |
| `capacitor.config.ts` | `pnpm exec cap sync/open` |

O gerenciador de pacotes é o **pnpm 12** (`packageManager` no `package.json` e
`pnpm-lock.yaml` na raiz). Instale com `pnpm install --frozen-lockfile`.

## O que ainda mora aqui

| Pasta | Conteúdo |
|---|---|
| `build/`, `deploy/` | **Cópias históricas.** Não são lidas por nada; a fonte é a raiz. |
| `styles/` | Config que é usada de fato: `.stylelintrc.cjs` (`pnpm run css:lint`) e `tailwind.config.ts` (histórico — Tailwind 4 é configurado via CSS, ver `docs/DESIGN.md` §9) |
| `env/` | `.env.example`, o modelo para copiar (veja abaixo) |

## Ambiente

O app e o MCP leem **`.env` na raiz** (gitignored):

```bash
cp config/env/.env.example .env
```

Variáveis do app (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) são lidas por
`app/core/config/env.ts`; sem elas o app roda em modo local (localStorage).
A `SUPABASE_SERVICE_ROLE_KEY` é lida só por `scripts/agenda-mcp.mjs` (Node).
Instruções completas em `docs/MCP.md` e `docs/SECRETS.md`.
