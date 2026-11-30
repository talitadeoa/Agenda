# Comandos uteis

## Desenvolvimento local

```bash
# Instalar dependencias (exato do lock; nao use --omit=dev por causa do MCP)
npm ci

# Rodar app local
npm run dev

# Build de producao
npm run build

# Rodar testes
npm test

# Typecheck / lint
npm run typecheck
npm run lint

# Verificar arquitetura
npm run check:arch

# Validacao completa
npm run validate
```

## Mobile (Capacitor)

```bash
npm run cap:sync
npm run cap:open:ios
npm run cap:open:android
npm run build:cap
```

## Banco / seguranca

```bash
# Aplicar SQL de hardening manualmente no ambiente alvo
# (usar console SQL do Supabase)
# security_hardening_rls.sql

# Conferir variaveis necessarias
cat .env.example
cat .env.local.example
```

## Git

```bash
# Status
git status

# Branch atual
git branch --show-current

# Historico recente
git log --oneline -20
```

## Vercel (deploy manual, opcional)

```bash
npx vercel pull --yes --environment=production
npx vercel build --prod
npx vercel deploy --prebuilt --prod
```
