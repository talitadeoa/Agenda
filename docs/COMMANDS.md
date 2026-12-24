# Comandos uteis

## Desenvolvimento local

```bash
# Instalar dependencias (exato do lock; nao use --prod por causa do MCP)
pnpm install --frozen-lockfile

# Configurar ambiente (o app e o MCP leem .env na raiz)
cp config/env/.env.example .env

# Rodar app local
pnpm run dev

# Build de producao
pnpm run build

# Rodar testes
pnpm test

# Loop rapido: um arquivo (~5 s) e tipos com cache (~12 s)
pnpm run test:file --test tests/<arquivo>.test.js
pnpm run typecheck:fast

# Typecheck completo
pnpm run typecheck
pnpm run lint

# Verificar arquitetura (fronteiras entre camadas)
pnpm run check:arch

# Verificar links e caminhos citados na documentacao
pnpm run docs:lint

# Validacao completa (gate)
pnpm run validate
```

## Mobile (Capacitor)

O config canonico e `capacitor.config.ts` **na raiz** (o CLI nao procura em
`config/`). Veja `config/README.md`.

```bash
pnpm run cap:sync          # build + copia os assets para android/ios
pnpm run cap:open:ios
pnpm run cap:open:android
pnpm run build:cap         # = pnpm run build && pnpm exec cap sync
```

## Banco / seguranca

Nao existe `.env.example` na raiz: o modelo e `config/env/.env.example`.
O roteiro de migracoes esta em `docs/MIGRATIONS_SUPABASE.md`; a politica de RLS
em `docs/SECURITY_RLS_SETUP.md`. Aplique SQL manualmente no SQL Editor do
Supabase — nao ha runner de migracao no repo.

`data/security_hardening_rls.sql` nao se aplica a projetos Supabase Auth (ver
`docs/SECURITY_RLS_SETUP.md`).

## Git

```bash
git status
git branch --show-current
git log --oneline -20
```

## Vercel (deploy manual, opcional)

```bash
pnpm dlx vercel pull --yes --environment=production
pnpm dlx vercel build --prod
pnpm dlx vercel deploy --prebuilt --prod
```
