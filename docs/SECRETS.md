# Segredos

Este repositório é **público**: nenhum segredo entra no código.

## Onde ficam

| Onde | O que vale |
|---|---|
| Local | `.env` (gitignored) com `SUPABASE_URL`, `SUPABASE_ANON_KEY` e, opcionalmente, `SUPABASE_SERVICE_ROLE_KEY`, `MCP_AUTH_TOKEN` |
| CI/CD | GitHub Actions Secrets (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`) |
| Produção | Variáveis de ambiente da Vercel (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `MCP_AUTH_TOKEN`) |

A `service_role` key **nunca** é embutida no bundle do browser: só o servidor MCP
(local em `scripts/agenda-mcp.mjs` e remoto na função `api/mcp.js`) a lê. O
`MCP_AUTH_TOKEN` é o bearer token que protege o endpoint remoto `/mcp`; sem ele
a função responde 503. Se qualquer um dos dois vazar, revogue e rotacione.

As chaves `VITE_*` são públicas por natureza (vão para o browser) — a proteção
dos dados é feita pelo Row Level Security no Supabase, não pelo sigilo da chave.
Ver [SECURITY.md](SECURITY.md) e [SECURITY_RLS_SETUP.md](SECURITY_RLS_SETUP.md).

## Varredura automática

`.github/workflows/security-scan.yml` roda
[Gitleaks](https://github.com/gitleaks/gitleaks) em todo push, em todo PR e
semanalmente — no histórico completo e no working tree.

## Se um segredo vazar

1. **Revogue e rotacione** a chave no provedor (Supabase, Vercel, GitHub).
   Rotacionar resolve; apagar do git é consequência, não causa.
2. Remova do histórico (`git filter-repo`) e force-push em todas as branches.
3. Confira os logs de acesso do provedor no período.
