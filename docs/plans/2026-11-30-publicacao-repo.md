# Publicação do repositório — plano de continuidade

Data: 2026-11-30
Status: **Fase 1 concluída**, Fase 2 (histórico) pendente de decisão

## Objetivo

Tornar o repositório apresentável e publicável como portfólio, sem expor dados
pessoais do app nem credenciais — no working tree **e** no histórico do Git.

## Fase 0 — Auditoria (concluída)

Metodologia: varredura do working tree (`git grep`), varredura do histórico
(`git grep <rev-list>`), inspeção de blobs grandes, verificação de `.env` nunca
versionado e checagem das branches remotas.

Contexto: `.env` responde com `configurado: true`, ou seja, **este clone fala
com a base de produção** (Projeto Supabase real, 1 usuário resolvido).

### Achados

| # | Achado | Onde | Risco |
|---|---|---|---|
| 1 | `dump_agenda.sql` (308 KB): 834 `notes`, 35 `pages`, 19 `backlog`, 4 `routines`, 6 `profiles` | commit `0ac389f` → removido em `62dbae8` | **Bloqueador** |
| 2 | `dump_supabase.mjs` com URL do projeto + chave publishable hardcoded | mesmos commits | Alto (junto com #1) |
| 3 | `data/planner-data.json`: UUID de conta, `username`, device id, backlog pessoal | working tree (versionado) | Alto |
| 4 | Nome pessoal nas instruções do MCP e na URL de clone da doc | `scripts/agenda-mcp.mjs`, `docs/MCP.md` | Médio |
| 5 | Domínio/email reais no `.env.example` | `config/env/.env.example` | Baixo |
| 6 | Sem `LICENSE`; `name: "new-Agenda"` | raiz/`package.json` | Higiene |
| 7 | README de 64 linhas, sem stack/estrutura | `README.md` | Higiene |
| 8 | Deploy duplicado (`ci.yml` + `deploy-vercel.yml`), Node 22 vs 20 | `.github/workflows` | Higiene |
| 9 | Template de agente não preenchido | `.github/agents/sec.agent.md` | Higiene |
| 10 | Sem varredura de segredos no CI | `.github/workflows` | Higiene |
| 11 | 30+ branches `backup/*`, `recovery-*`, `tree-snapshot*`, `pr-21*` + 3 tags `backup/*` | `origin` | Ruído |

Confirmado **negativo**: `.env` nunca versionado; nenhuma private key,
`service_role`, `ghp_`, `sk-` ou `AIza` no histórico.

## Fase 1 — Higiene do working tree (concluída em `c37bc46`)

- `git rm --cached` + `.gitignore` para `/data/*.json`, `/.mcp.json`, `/.opencode/`
- PII neutralizada: `agenda.exemplo.com`/`admin@exemplo.com`,
  "uma Agenda pessoal" nas instruções do MCP, `<seu-usuario>` na doc
- `LICENSE` MIT; `package.json`/`package-lock.json` com `name: agenda` e `license`
- README novo (stack, arquitetura, segurança, MCP, deploy, licença)
- `ci.yml` só com CI; deploy só em `deploy-vercel.yml` (Node 22, `VERCEL_ENV`)
- `security-scan.yml` com Gitleaks (push, PR e semanal)
- `sec.agent.md` removido (template vazio)

Verificação: `npm run check:arch` ok, `node --check scripts/agenda-mcp.mjs` ok,
YAML dos 3 workflows ok, `npm ci --dry-run` ok. Testes: 608 passando (rodados
antes das mudanças; nenhuma mudança toca código de teste).

> Observação de segurança: o `LICENSE` cita o nome completo por opção de
> autoria. Se a publicação for anônima, trocar por `agenda contributors`.

## Fase 2 — Saneamento do histórico (pendente)

`git-filter-repo` não está instalado; `bfg` também não. Ordem sugerida:

1. **Backup**: `git clone --mirror . ../agenda-backup-pre-filtro.git`
2. **Instalar**: `brew install git-filter-repo`
3. **Remover caminhos sensíveis de todas as refs**:
   `git filter-repo --invert-paths --path dump_agenda.sql --path dump_supabase.mjs`
4. **Rotacionar chaves**: Supabase → Revoke/rotate da legacy `anon`/`service_role`
   e regenerar as chaves publishable/secret. O dump expõe a ref do projeto;
   rotacionar é obrigatório independente do filtro.
5. **Reescrever o remoto**: `git push --force --all` e `git push --force --tags`
   (coordenação: qualquer outro clone precisa ser re-clonado).
6. **Expiração de caches**: pedir remoção de cache ao GitHub Support não é
   necessário se o push for feito com filter-repo (blobs ficam inacessíveis),
   mas manter a alternativa caso o repo já tenha sido público.

Critério de aceite: `git log --all --diff-filter=A --name-only | grep -E "dump_"` vazio
e `git cat-file -s 02c4292` falhando com "Not a valid object name".

## Fase 3 — Limpeza do remoto

- Apagar branches de trabalho/backup: `backup/*`, `recovery-*`,
  `tree-snapshot*`, `olddev`, `pr-21*`, `refactoragenda*`, `todos-os-temas`,
  `escala`, `ogview`, `mobile`.
- Apagar tags `backup/*`.
- Manter `master` (ou renomear para `main` e ajustar `ci.yml`/`deploy-vercel.yml`,
  que já aceitam os dois).
- Branch protection em `main` + Dependabot já configurado.

## Fase 4 — Vitrine pública

- [ ] Screenshots/GIF no README (`docs/assets/`), light + dark.
- [ ] Repositório como **template/self-hosted**: doc "rodando com seu próprio
      Supabase" (aplicar `data/*.sql` na ordem documentada em
      `docs/MIGRATIONS_SUPABASE.md`).
- [ ] Decidir se `docs/plans/*`, `docs/PROMPT-*.md`, `docs/NEXT_STEPS.md` e
      `docs/REFACTORING_MAP.md` continuam versionados (são diário de trabalho;
      bom sinal de processo, mas verbosos).
- [ ] `CONTRIBUTING.md` curto (branch, gate `npm run validate`, commits).
- [ ] Revisar CI: rodar `npm test` também no job de deploy já é coberto pelo CI.
- [ ] Avaliar `npm audit`/`gitleaks` como required checks.

## Riscos e cuidados

- O filtro reescreve hashes: PRs abertas e clones antigos precisam ser refeitos.
- Nenhuma revogação/rotação foi executada (exige acesso ao painel Supabase).
- Não publicar enquanto a Fase 2 não estiver concluída.
