---
name: add-mcp-tool
description: Use ao adicionar ou alterar ferramenta no servidor MCP agenda (scripts/agenda-mcp.mjs), incluindo schema, callTool, dry_run, annotations e testes. Segue a receita 3 de docs/AGENT_RECIPES.md.
---

# Adicionar ferramenta no MCP

Receita completa: `docs/AGENT_RECIPES.md` seção 3. O MCP expõe só os DADOS da agenda via Supabase REST (`service_role`), não o código.

## Ordem

1. `TABLES` / `TABLE_NOTES` em `scripts/agenda-mcp.mjs` — se for tabela nova: `userScoped`, `columns`, `writable` (⊆ `columns`, sem `user_id`), `searchable`, nota de domínio.
2. `TOOLS` — `name`, `description` (> 10 chars), `inputSchema` (objeto), `annotations` (`READ_ANNOTATIONS` para leitura; `WRITE_ANNOTATIONS` para escrita; `DELETE_ANNOTATIONS` para exclusão).
3. Escrita: `confirm` em `properties` E `required`; adicione `dry_run` opcional; no `case` do `callTool`, valide primeiro (`tableDef`, `assertColumns`) e retorne o preview quando `args.dry_run === true` ANTES de `requireWrite(args.confirm)`.
4. `case` em `callTool` — leitura: `rest(...)` + `buildQuery`; escrita: `requireWrite(args.confirm)`, injete `user_id` via `ENV_USER_ID || await resolveUserId()`, `rest(...)` e `appendLog({ action, table, id, fields })`.
5. Teste em `tests/agenda-mcp.test.js` — inclua o nome em `WRITE_TOOLS` ou `READ_TOOLS`; cubra helpers puros exportados.
6. `INSTRUCTIONS` e `docs/MCP.md` — atualize a tabela de ferramentas e regras.

## Invariantes (testadas)

- `writable` ⊆ `columns`; `user_id` nunca gravável.
- Ferramentas de escrita exigem `confirm` no schema; leitura não.
- `buildQuery` valida colunas e clampa `limit` em 500.
- Leitura declara `annotations.readOnlyHint: true`.
- Escrita bypassa RLS: escopo é `scopedFilters` + `user_id` injetado.

## Armadilhas

- O teste valida schema, não runtime: esquecer `requireWrite(args.confirm)` passa no teste.
- `columns` é allowlist de filtro e de `fields`; `searchable` ⊆ `columns`.
- Coluna nova só depois da migração aplicada em produção (ex.: `routines.order`).
- Não quebre o guard `IS_MAIN` (importar o módulo nos testes não deve abrir stdio).
- `agenda_toggle_task` grava `completed` e `completed_at` juntos.

## Verificar

```bash
npm run test:file -- --test tests/agenda-mcp.test.js
npm run mcp:check   # smoke de leitura; exige .env com service_role
```

No fim: `npm run validate`.
