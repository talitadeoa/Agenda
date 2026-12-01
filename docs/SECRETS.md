# Segredos

Este repositório é **público**: nenhum segredo entra no código.

## Onde ficam

| Onde | O que vale |
|---|---|
| Local | `.env` (gitignored) com `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e, opcionalmente, `SUPABASE_SERVICE_ROLE_KEY` |
| CI/CD | GitHub Actions Secrets (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`) |
| Produção | Variáveis de ambiente da Vercel |

A `service_role` key **nunca** é embutida no bundle: só o servidor MCP local a lê,
a partir do `.env` da sua máquina.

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
