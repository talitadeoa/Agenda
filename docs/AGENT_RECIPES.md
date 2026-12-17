# Receitas para agentes

Passo-a-passo das mudanças mais comuns, rastreado em casos reais. Gate: `npm run validate`. No loop: `npm run check:arch`, `npm run typecheck:fast` e `npm run test:file -- --test tests/<arquivo>.test.js`.

Âncoras apontam para arquivo e símbolo (`arquivo#Simbolo`), não para número de linha — resolva com grep.

Regras globais (`scripts/check-arch.mjs#rules`): `@api/client` só em `app/api/*`; `shared` não importa `api/core/features/layouts`; `layouts/mobile` não importa `features/*/store/*`; superfície mobile via `interactionActions`; rota top-level sem `@api/*`/`fetch`/`localStorage`; `features` sem `mapDb*`/`toDb*` nem mappers de payload/realtime (mappers em `app/api`); estrutura padrão de `store/` por feature (exceções allowlist). Provider montado em `FeatureProviders.tsx` é verificado por `tests/feature-providers-composition.test.js`.

## 1. Feature slice

Caso real: `dayMood`.

**Criar, nesta ordem** (todos sob `app/features/<nova>/`):

1. `app/features/<nova>/domain/<regra>.ts` puro — modelo `app/features/dayMood/domain/dayMood.ts`.
2. `store/state.ts` — modelo `app/features/dayMood/store/state.ts`.
3. `store/actions.ts` — modelo `app/features/dayMood/store/actions.ts`.
4. `store/reducer.ts` — modelo `app/features/dayMood/store/reducer.ts`.
5. `store/selectors.ts` — modelo `app/features/dayMood/store/selectors.ts`.
6. `store/context.tsx` — provider completo em `app/features/dayMood/store/context.tsx`.
7. `store/index.ts` — barrel, modelo `app/features/dayMood/store/index.ts`.
8. `hooks/use<Nova>.ts` — reexport de 1 linha, `app/features/dayMood/hooks/useDayMood.ts`.
9. `index.ts` — barrel público, modelo `app/features/dayMood/index.ts`.

**Editar:** `app/features/index.ts` (reexportar hook+provider) → `app/features/providers/composition.ts` (`FEATURE_PROVIDER_ORDER` E `FEATURE_PROVIDER_DEPENDENCIES`) → `app/features/providers/FeatureProviders.tsx` (UI em `UiFeatureProviders`, dados refreshable em `RefreshableDomainDataProviders`, agenda em `AgendaFeatureProviders`) → se persistir local: `app/shared/utils/localStorageSync.ts#STORAGE_KEYS` e `app/api/sync.ts#syncLocalDataToSupabase` (cada chave tem seu bloco, incluindo `projects`).

```ts
// app/features/dayMood/store/state.ts
export interface DayMoodState {
  byDate: Record<string, DayMood>;
  history: DayMoodHistoryEntry[];
  isLoaded: boolean;
}
```

```ts
// app/features/providers/composition.ts
"day-mood",
"day-mood": ["ui-settings"],
```

```tsx
// app/features/providers/FeatureProviders.tsx
<NotesFeatureProvider>
  <CelebrationProvider>{children}</CelebrationProvider>
</NotesFeatureProvider>
```

**O `check:arch` cobra:** `features` sem `@api/client` — use `@api/<entidade>`; `features/mobile` sem `@features/interaction/store`; `shared` sem `features`; estrutura padrão do `store/` (exceções allowlist no script). `FeatureProviders.tsx` valida a ordem declarada em runtime (`areProviderDependenciesSatisfied`) e `tests/feature-providers-composition.test.js` verifica que cada provider declarado está montado na árvore.

**Verificar:** `npm run check:arch`, `npm run typecheck:fast`, `npm run test:file -- --test tests/feature-providers-composition.test.js`, `npm run test:file -- --test tests/feature-stores.test.js`.

**Armadilhas:**
- **`composition.ts` não é runtime.** Registrar na ordem sem envolver o provider não monta nada; o teste de composição falha se o componente não estiver montado ou se o aninhamento JSX divergir de `FEATURE_PROVIDER_ORDER`.
- **Dependência = contexto de leitura.** `notes` depende de `calendar`+`routines`, `celebration` dos três, `data-maintenance` de `routines`+`backlog`+`projects` (`app/features/providers/composition.ts#FEATURE_PROVIDER_DEPENDENCIES`).
- **`useFeatureRuntime()` lança fora do provider** (`app/features/providers/FeatureRuntime.tsx#useFeatureRuntime`). `estatisticas.tsx` e `lunacoes.tsx` montam providers próprios via `app/routes/StandaloneShell.tsx#StandaloneFeatureProviders` (`FeatureRuntimeProvider` + `UiSettingsProvider` + `DayMoodProvider` + `MobileProvider`); provider que use feedback e fique só no `FeatureProviders` não é montado nessas rotas.
- **Logoff/login duplica dados** se gravar estado remoto no `localStorage` na troca de identidade: `useIdentityReset` antes de `useAuthGatedInit` (`app/features/metas/store/context.tsx#MetasProvider`) + `useLocalFallbackSync` (`app/shared/hooks/useLocalFallbackSync.ts#useLocalFallbackSync`).
- **`metas` não é bom modelo:** `actions/reducer/selectors` são mortos e o provider usa `useState` (`app/features/metas/store/context.tsx#MetasProvider`). Copie `dayMood`/`notes`.
- **`value` sem `useMemo`** re-renderiza a árvore (`app/features/dayMood/store/context.tsx#DayMoodProvider`).
- **Realtime exige três registros**: publicação no banco (receita 2), união `TableName` em `app/api/realtime.ts#TableName` e `.on(...)` em `app/api/realtime.ts#subscribeToRealtimeChanges`.

## 2. Tabela no Supabase

Caso real: time blocking (`data/time_blocking_migration.sql` + `app/api/notes.ts`).

**Criar/editar, nesta ordem:** `data/<assunto>_migration.sql` idempotente (modelos: `data/time_blocking_migration.sql` colunas+índice, `data/metas_migration.sql` tabela+RLS, `data/day_mood_migration.sql` tabela+unique+RLS+realtime) → aplicar no SQL Editor antes do deploy (`docs/MIGRATIONS_SUPABASE.md`) → `app/api/database.types.ts` (coluna em `Row`/`Insert`/`Update`; modelo `notes` em `app/api/database.types.ts#Database`) → `app/shared/types/index.ts` (campo, ex. `startTime` em `NoteBlock`) → `app/shared/utils/validation.ts` (sanitizer, ex. `sanitizeNoteBlock`) → `app/api/<entidade>.ts` (`mapDbXRow` + `toDbXRow` passando pelo sanitizer; modelos `app/api/notes.ts#mapDbNoteToNoteBlock`/`toDbRow`, `app/api/metas.ts#mapDbMetaRow`/`toDbMetaRow`, `app/api/pages.ts#toDbPageRow`) → realtime (`app/api/realtime.ts#TableName` + `alter publication`, `data/day_mood_migration.sql`) → MCP (receita 3).

```sql
-- data/time_blocking_migration.sql
alter table public.notes add column if not exists start_time time;
alter table public.notes add column if not exists end_time time;
create index if not exists idx_notes_user_date_start_time
  on public.notes (user_id, date, start_time);
```

```ts
// app/api/notes.ts — row -> domínio (mapDbNoteToNoteBlock) e domínio -> insert (toDbRow)
startTime: row.start_time ?? undefined,
start_time: safe.startTime ?? null,
```

**O que o RLS exige** (`data/metas_migration.sql`): `user_id` na tabela + RLS ligada + uma policy `for all using (auth.uid() = user_id)`, com `drop policy if exists` antes do `create` (idempotência):

```sql
alter table metas enable row level security;
drop policy if exists "Users can CRUD own metas" on metas;
create policy "Users can CRUD own metas" on metas
  for all using (auth.uid() = user_id);
```

Mesmo padrão em `data/supabase_schema.sql` (notes/backlog). **Não copie `data/security_hardening_rls.sql`**: ele endurece as tabelas do Better Auth (`user/session/account/verification`) com deny-all e não afeta as do app.

**Verificar:** `npm run typecheck:fast` e `npm run test:file -- --test tests/api-mappers.test.js` (modelo: `tests/metas-mappers.test.js`). Não há teste de banco: rode a query de conferência do fim da migração (ex.: `data/day_mood_migration.sql`).

**Armadilhas:**
- **Tipos são escritos à mão** (sem `supabase gen types`; futuro em `docs/NEXT_STEPS.md`). Coluna no banco sem tipo → erro de TS; tipo sem banco → erro 400.
- **Nullability do `Row` espelha o SQL**: `notes.text` é `string | null`; `pages.pinned` é `boolean` porque o SQL diz `not null default false` (`data/pages_pinned_migration.sql`).
- **Upsert precisa de unique index no SQL** (`data/day_mood_migration.sql`).
- **Degrade sem a migração**: retry sem a coluna quando o erro cita o nome dela — `app/api/metas.ts` (`months`) e `app/api/routines.ts` (`order`).
- **Realtime silencioso**: tabela fora de `supabase_realtime` não dá erro, só não chega evento; fora de `TableName` dá erro de tipo.
- **Migração não pode resetar ordem**: `data/routines_order_migration.sql` faz backfill incondicional e zera ordem manual; prefira o bloco guardado de `docs/MIGRATIONS_SUPABASE.md`.
- `data/supabase_schema.sql` é o snapshot de instalação nova; atualize junto.

## 3. Ferramenta no MCP

Caso real: `agenda_add_task` (`scripts/agenda-mcp.mjs`).

**Editar, nesta ordem:** `TABLES` + `TABLE_NOTES` (`scripts/agenda-mcp.mjs#TABLES`; tabela nova exige `userScoped`, `columns`, `writable`, `searchable`, com `writable` ⊆ `columns` e sem `user_id`; nota de domínio em `TABLE_NOTES`) → `TOOLS` (`scripts/agenda-mcp.mjs#TOOLS`; `name`, `description` > 10 chars, `inputSchema`, `annotations`; em escrita `confirm` em `properties` E `required`, mais `dry_run` opcional) → `case` em `callTool` (`scripts/agenda-mcp.mjs#callTool`; valide com `tableDef`/`assertColumns`, devolva preview se `args.dry_run === true`, senão chame `requireWrite(args.confirm)` em `scripts/agenda-mcp.mjs#requireWrite`, injete `user_id` via `ENV_USER_ID || await resolveUserId()`, chame `rest(...)` e registre `appendLog({ action, table, id, fields })`) → teste em `tests/agenda-mcp.test.js` (incluir em `WRITE_TOOLS` ou `READ_TOOLS`; cobrir annotations/helpers/dry_run) → `INSTRUCTIONS` (`scripts/agenda-mcp.mjs#INSTRUCTIONS`) e `docs/MCP.md`.

```js
// scripts/agenda-mcp.mjs#TOOLS
{
  name: "agenda_add_task",
  description: "Cria uma tarefa (note) para um dia. Exige confirm=true.",
  inputSchema: {
    type: "object",
    properties: {
      text: { type: "string" },
      date: { type: "string", description: "YYYY-MM-DD; padrão hoje." },
      is_checkbox: { type: "boolean", description: "Padrão true." },
      parent_id: { type: "string", description: "Opcional: subtarefa de outra note." },
      confirm: { type: "boolean" },
    },
    required: ["text", "confirm"],
  },
},
```

```js
// scripts/agenda-mcp.mjs#callTool
case "agenda_add_task": {
  requireWrite(args.confirm);
  const data = {
    text: args.text, date: args.date || todayLocal(),
    is_checkbox: args.is_checkbox !== false, completed: false,
    user_id: ENV_USER_ID || (await resolveUserId()),
  };
  const rows = await rest("notes", {
    method: "POST", body: data, prefer: "return=representation",
  });
  const created = Array.isArray(rows) ? rows[0] : rows;
  appendLog({ action: "create", table: "notes", id: created?.id ?? null });
  return created;
}
```

**Invariantes do teste:** `writable` ⊆ `columns`; `user_id` nunca gravável; `WRITE_TOOLS` com `confirm` obrigatório; `READ_TOOLS` sem `confirm`; descrição > 10 e schema objeto; `annotations.readOnlyHint` em leitura; `buildQuery` valida colunas e clampa `limit` em 500; `dry_run` devolve preview sem rede.

**Verificar:** `npm run test:file -- --test tests/agenda-mcp.test.js` e `npm run mcp:check` (smoke de leitura; exige `.env` com service_role).

**Armadilhas:**
- **O teste valida schema, não runtime.** Esquecer `requireWrite(args.confirm)` passa no teste e a ferramenta escreve sem confirmação (`confirm === true`).
- **`columns` é allowlist de query**: fora dela, filtro lança "Filtro inválido" (`assertColumns`/`buildQuery`) e busca rejeita. `searchable` ⊆ `columns`.
- **`routines` já inclui `order`** em `columns`/`writable`, mas a base de produção pode não ter a coluna: há fallback no app (`app/api/routines.ts`) e no MCP (`restWrite` repete sem `order`). Só adicione coluna nova após a migração aplicada em todo ambiente.
- **Não quebre o guard de import**: o servidor stdio só sobe via `IS_MAIN`; mantenha `TABLES`, `TOOLS`, `callTool`, `tableDef`, `buildQuery` e `encodeFilter` exportados.
- **Escrita bypassa RLS** (service role): o escopo é só `scopedFilters` + `user_id` injetado — por isso `user_id` não é gravável.
- **Delete em notes cascateia filhos manualmente** até 20 níveis (`callTool`); outras tabelas não têm cascata.
- **Schema de dados fica em `TABLES` + `TABLE_NOTES`** (`scripts/agenda-mcp.mjs`) e é exposto pela ferramenta `agenda_schema` e pelo resource `agenda://schema`; `AGENTS.md` é o guia de código dos agentes, não o schema das tabelas.
- **`notes.columns` inclui `completed_at`**, mas `writable` não; para escrever conclusão use `agenda_toggle_task`, que grava `completed` e `completed_at` juntos.

## 4. Rota

Caso real: `paginas` / `paginas/:pageId`.

**Criar/editar, nesta ordem:** `app/routes.ts` — dentro de `layout("routes/agenda-shell.tsx", [...])` se precisa dos providers, ou no topo com providers próprios (`estatisticas`/`lunacoes`/`painel`); catch-all `*` por último → `app/routes/<nome>.tsx` (`meta()` + default; modelos `app/routes/pages.tsx`, com params `app/routes/project-detail.tsx`, redirect `app/routes/home.tsx`; rota top-level usa `app/routes/StandaloneShell.tsx`) → view em `app/routes/agenda/AgendaContent.tsx` (`activeTab: "calendar" | "pages" | "projects"`) ou `app/components/<X>View/` se standalone (`StatisticsView`, `LunationsView`, `PainelView`) → helpers de navegação em `app/routes/agenda/navigation.ts`, testados em `tests/navigation.test.js`.

```ts
// app/routes.ts
layout("routes/agenda-shell.tsx", [
  route(":date", "routes/Agenda.tsx"),
  route("paginas", "routes/pages.tsx"),
  route("paginas/:pageId", "routes/page-detail.tsx"),
  route("projetos", "routes/projects.tsx"),
  route("projetos/:projectId", "routes/project-detail.tsx"),
]),
```

```tsx
// app/routes/pages.tsx — rota fina inteira (meta() fica acima)
export default function PagesRoute() {
  return <AgendaContent activeTab="pages" />;
}
```

```tsx
// app/routes/page-detail.tsx
const { pageId } = useParams();
return <AgendaContent activeTab="pages" routePageId={pageId ?? null} />;
```

**Regra da rota fina:** sem `@api/client` (`scripts/check-arch.mjs#rules`); rota top-level (`app/routes/*.tsx`) não usa `@api/*`, `fetch(` nem `localStorage` (check automático); em subpastas como `app/routes/agenda/`, chamar `@api/<entidade>` é permitido (`app/routes/agenda/useTaskInteractions.ts`), mas prefira mover para a feature; sem regra de negócio — vai para `features/<x>/domain` ou `app/routes/agenda/application/` (testados direto: `tests/agenda-task-use-cases.test.js`); providers ficam no layout (`app/routes/agenda-shell.tsx`).

**Verificar:** `npm run typecheck:fast` (roda typegen antes do tsc), `npm run check:arch`, `npm run test:file -- --test tests/navigation.test.js`.

**Armadilhas:**
- **Rota fora do layout não tem provider.** No topo, use `StandaloneFeatureProviders` de `app/routes/StandaloneShell.tsx#StandaloneFeatureProviders` e, se precisar de stores de dados, monte-os como `app/routes/painel.tsx#PainelRoute`; senão `useFeatureRuntime`/`useUiSettings` lançam.
- **`./+types/<rota>` só existe após o typegen** (`npm run typecheck`). Sem ele, `meta()` sem tipo (`pages.tsx`); com ele, `meta({ params }: Route.MetaArgs)` (`Agenda.tsx`).
- **`ssr: false`** (`react-router.config.ts`): use `clientLoader` como `home.tsx`, nunca loader de servidor.
- **Caminhos em `routes.ts` são relativos a `app/`** — `routes/pages.tsx`, sem prefixo `app/`. Rotas estáticas vencem a dinâmica; só o `*` precisa ser o último.
- **Contrato de shell**: `tests/auto-hide-bar.test.js` exige as duas `AutoHideBar` no `StandaloneShell.tsx` e que `estatisticas.tsx`, `lunacoes.tsx` e `painel.tsx` usem `StandaloneShell`.
- **Celebration pertence só à rota do dia** (`app/routes/Agenda.tsx`); não mova para o layout.
