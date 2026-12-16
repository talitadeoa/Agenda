# Comandos uteis

## Desenvolvimento local

```bash
# Instalar dependencias (exato do lock; nao use --omit=dev por causa do MCP)
npm ci

# Configurar ambiente (o app e o MCP leem .env na raiz)
cp config/env/.env.example .env

# Rodar app local
npm run dev

# Build de producao
npm run build

# Rodar testes
npm test

# Loop rapido: um arquivo (~5 s) e tipos com cache (~12 s)
npm run test:file -- --test tests/<arquivo>.test.js
npm run typecheck:fast

# Typecheck completo
npm run typecheck
npm run lint

# Verificar arquitetura (fronteiras entre camadas)
npm run check:arch

# Verificar links e caminhos citados na documentacao
npm run docs:lint

# Validacao completa (gate)
npm run validate
```

## Mobile (Capacitor)

O config canonico e `capacitor.config.ts` **na raiz** (o CLI nao procura em
`config/`). Veja `config/README.md`.

```bash
npm run cap:sync          # build + copia os assets para android/ios
npm run cap:open:ios
npm run cap:open:android
npm run build:cap         # = npm run build && npx cap sync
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
npx vercel pull --yes --environment=production
npx vercel build --prod
npx vercel deploy --prebuilt --prod
```
