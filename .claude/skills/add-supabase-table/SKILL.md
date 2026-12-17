---
name: add-supabase-table
description: Use ao adicionar coluna ou tabela no Supabase (migração SQL, tipos, sanitizer, mapper, realtime, MCP). Segue a receita 2 de docs/AGENT_RECIPES.md.
---

# Adicionar tabela/coluna no Supabase

Receita completa: `docs/AGENT_RECIPES.md` seção 2. O SQL é aplicado manualmente no SQL Editor do Supabase (não há runner no repo).

## Ordem

1. `data/<assunto>_migration.sql` idempotente (`if not exists`; `drop policy if exists` antes de `create policy`). Modelos: `data/time_blocking_migration.sql`, `data/metas_migration.sql`, `data/day_mood_migration.sql`.
2. Aplicar no SQL Editor antes do deploy (ver `docs/MIGRATIONS_SUPABASE.md`).
3. `app/api/database.types.ts` — coluna em `Row`/`Insert`/`Update` (tipos são escritos à mão; nullability espelha o SQL).
4. `app/shared/types/index.ts` — campo no domínio.
5. `app/shared/utils/validation.ts` — sanitizer (ex.: `sanitizeNoteBlock`).
6. `app/api/<entidade>.ts` — mapper row↔domínio passando pelo sanitizer (ex.: `mapDbNoteToNoteBlock`, `toDbRow`).
7. Realtime: `alter publication supabase_realtime add table ...`, união `TableName` e `.on(...)` em `app/api/realtime.ts`.
8. MCP: `scripts/agenda-mcp.mjs` (`TABLES` + `TABLE_NOTES`) — use a skill `add-mcp-tool` se for expor nova ação.
9. Atualize `data/supabase_schema.sql` (snapshot de instalação nova).

## RLS obrigatório

Toda tabela do app tem `user_id` + RLS + policy `for all using (auth.uid() = user_id)`. NÃO copie `data/security_hardening_rls.sql` (é do Better Auth).

## Armadilhas

- Coluna nova em produção: adicione fallback de retry sem a coluna (ver `app/api/metas.ts` e `app/api/routines.ts`) quando o ambiente pode não ter a migração.
- Upsert exige unique index no SQL.
- Tabela fora de `supabase_realtime` não dá erro, só não recebe eventos.
- Migração não pode resetar ordem manual (ver bloco guardado em `docs/MIGRATIONS_SUPABASE.md`).
- `check:arch` proíbe definir `mapDb*`/`toDb*` dentro de `app/features` — mappers ficam em `app/api`.

## Verificar

```bash
npm run typecheck:fast
npm run test:file -- --test tests/api-mappers.test.js
npm run test:file -- --test tests/agenda-mcp.test.js
npm run check:arch
```

Rode a query de conferência do fim da migração. No fim: `npm run validate`.
