# Receitas para agentes

Passo-a-passo das mudanças mais comuns, rastreado em casos reais. Gate: `npm run validate`. No loop: `npm run check:arch`, `npm run typecheck:fast` e `npm run test:file -- --test tests/<arquivo>.test.js`.

Regras globais (`scripts/check-arch.mjs:27-97`): `@api/client` só em `app/api/*`; `shared` não importa `api/core/features/layouts`; `layouts/mobile` não importa `features/*/store/*`; superfície mobile via `interactionActions`. O script NÃO valida estrutura de store, rota fina nem provider montado.

## 1. Feature slice

Caso real: `tags`.

**Criar, nesta ordem** (todos sob `app/features/<nova>/`):

1. `app/features/<nova>/domain/<regra>.ts` puro — modelo `app/features/tags/domain/tagCatalog.ts`.
2. `store/state.ts` — modelo `app/features/tags/store/state.ts:3-13`.
3. `store/actions.ts` — modelo `app/features/tags/store/actions.ts:4-44`.
4. `store/reducer.ts` — modelo `app/features/tags/store/reducer.ts:5-27`.
5. `store/selectors.ts` — modelo `app/features/tags/store/selectors.ts:3-13`.
6. `store/context.tsx` — provider completo em `app/features/tags/store/context.tsx:36-135`.
7. `store/index.ts` — barrel, modelo `app/features/tags/store/index.ts:1-15`.
8. `hooks/use<Nova>.ts` — reexport de 1 linha, `app/features/tags/hooks/useTags.ts:1-5`.
9. `index.ts` — barrel público, modelo `app/features/tags/index.ts:1-31`.

**Editar:** `app/features/index.ts` (reexportar hook+provider, modelo linha 24) → `app/features/providers/composition.ts` (`FEATURE_PROVIDER_ORDER` `:1-15` E `FEATURE_PROVIDER_DEPENDENCIES` `:17-31`) → `app/features/providers/FeatureProviders.tsx` (UI `:122-130`, dados refreshable `:100-120` ou agenda `:132-140`) → se persistir local: `app/shared/utils/localStorageSync.ts:7-18,55-64` e `app/api/sync.ts:118-237` (cada chave tem seu bloco, incluindo `projects` em `:149-162`).

```ts
// app/features/tags/store/state.ts:3-13
export interface TagsState {
  historicalUsage: TagUsage[]; recentUsage: TagUsage[]; activeTag: string | null;
}
export const initialTagsState: TagsState = {
  historicalUsage: [], recentUsage: [], activeTag: null,
};
```

```ts
// app/features/providers/composition.ts:13,29
"tags",
tags: ["notes", "backlog"],
```

```tsx
// app/features/providers/FeatureProviders.tsx:132-140
<NotesFeatureProvider>
  <TagsProvider><CelebrationProvider>{children}</CelebrationProvider></TagsProvider>
</NotesFeatureProvider>
```

**O `check:arch` cobra:** `features` sem `@api/client` (`:53-58`) — use `@api/<entidade>`; `features/mobile` sem `@features/interaction/store` (`:78-83`); `shared` sem `features` (`:40-46`). A única validação automática de composição é o throw de `FeatureProviders.tsx:31-38`, que compara a ordem declarada, não a árvore JSX.

**Verificar:** `npm run check:arch`, `npm run typecheck:fast`, `npm run test:file -- --test tests/feature-providers-composition.test.js`, `npm run test:file -- --test tests/feature-stores.test.js`.

**Armadilhas:**
- **`composition.ts` não é runtime.** Registrar na ordem sem envolver o provider não monta nada; o inverso também não falha (`tests/feature-providers-composition.test.js:10-18` só valida a lista).
- **Dependência = contexto de leitura.** `notes` depende de `calendar`+`routines` (`composition.ts:28`), `tags` de `notes`+`backlog` (`:29`), `celebration` dos três (`:30`), `data-maintenance` de `routines`+`backlog`+`projects` (`:27`).
- **`useFeatureRuntime()` lança fora do provider** (`FeatureRuntime.tsx:37-47`). `estatisticas.tsx` e `lunacoes.tsx` montam providers próprios via `app/routes/StandaloneShell.tsx:88-100` (`FeatureRuntimeProvider` + `UiSettingsProvider` + `DayMoodProvider` + `MobileProvider`); provider que use feedback e fique só no `FeatureProviders` não é montado nessas rotas.
- **Logoff/login duplica dados** se gravar estado remoto no `localStorage` na troca de identidade: `useIdentityReset` antes de `useAuthGatedInit` (`metas/store/context.tsx:73,83`) + `useLocalFallbackSync` (`app/shared/hooks/useLocalFallbackSync.ts:5-13`).
- **`metas` não é bom modelo:** `actions/reducer/selectors` são mortos e o provider usa `useState` (`metas/store/context.tsx:68`). Copie `tags`/`notes`.
- **`value` sem `useMemo`** re-renderiza a árvore (`app/features/tags/store/context.tsx:103-124`).
- **Realtime exige três registros**: publicação no banco (receita 2), união `TableName` em `app/api/realtime.ts:7-15` e `.on(...)` em `ensureChannel` (`:45-100`).

## 2. Tabela no Supabase

Caso real: time blocking (`data/time_blocking_migration.sql` + `app/api/notes.ts`).

**Criar/editar, nesta ordem:** `data/<assunto>_migration.sql` idempotente (modelos: `data/time_blocking_migration.sql:1-16` colunas+índice, `data/metas_migration.sql:1-24` tabela+RLS, `data/day_mood_migration.sql:1-69` tabela+unique+RLS+realtime) → aplicar no SQL Editor antes do deploy (`docs/MIGRATIONS_SUPABASE.md:1-5`) → `app/api/database.types.ts` (coluna em `Row`/`Insert`/`Update`; modelo `notes` `:48-95`) → `app/shared/types/index.ts` (campo, ex. `startTime` `:45-48`) → `app/shared/utils/validation.ts` (sanitizer, ex. `sanitizeNoteBlock` `:198-221`) → `app/api/<entidade>.ts` (`mapDbXRow` + `toDbXRow` passando pelo sanitizer; modelos `app/api/notes.ts:50-86`, `app/api/metas.ts:18-68`, `app/api/pages.ts:19-46`) → realtime (`app/api/realtime.ts` + `alter publication`, `day_mood_migration.sql:47-62`) → MCP (receita 3).

```sql
-- data/time_blocking_migration.sql:8-16
alter table public.notes add column if not exists start_time time;
alter table public.notes add column if not exists end_time time;
create index if not exists idx_notes_user_date_start_time
  on public.notes (user_id, date, start_time);
```

```ts
// app/api/notes.ts:59 e :83 — row -> domínio e domínio -> insert
startTime: row.start_time ?? undefined,
start_time: safe.startTime ?? null,
```

**O que o RLS exige** (`data/metas_migration.sql:18-22`): `user_id` na tabela + RLS ligada + uma policy `for all using (auth.uid() = user_id)`, com `drop policy if exists` antes do `create` (idempotência):

```sql
alter table metas enable row level security;
drop policy if exists "Users can CRUD own metas" on metas;
create policy "Users can CRUD own metas" on metas
  for all using (auth.uid() = user_id);
```

Mesmo padrão em `data/supabase_schema.sql:106-109` (notes) e `:122-125` (backlog). **Não copie `data/security_hardening_rls.sql`**: ele endurece as tabelas do Better Auth (`user/session/account/verification`) com deny-all e não afeta as do app (`:198-199`).

**Verificar:** `npm run typecheck:fast` e `npm run test:file -- --test tests/api-mappers.test.js` (modelo: `tests/metas-mappers.test.js:8-27`). Não há teste de banco: rode a query de conferência do fim da migração (ex.: `data/day_mood_migration.sql:64-69`).

**Armadilhas:**
- **Tipos são escritos à mão** (sem `supabase gen types`; futuro em `docs/NEXT_STEPS.md:151`). Coluna no banco sem tipo → erro de TS; tipo sem banco → erro 400.
- **Nullability do `Row` espelha o SQL**: `notes.text` é `string | null` (`app/api/database.types.ts:53`); `pages.pinned` é `boolean` porque o SQL diz `not null default false` (`data/pages_pinned_migration.sql:4-5`).
- **Upsert precisa de unique index no SQL** (`data/day_mood_migration.sql:18-20`).
- **Degrade sem a migração**: retry sem a coluna quando o erro cita o nome dela — `app/api/metas.ts:122-131` (`months`) e `app/api/routines.ts:262-266` (`order`).
- **Realtime silencioso**: tabela fora de `supabase_realtime` não dá erro, só não chega evento; fora de `TableName` dá erro de tipo.
- **Migração não pode resetar ordem**: `data/routines_order_migration.sql:8-16` faz backfill incondicional e zera ordem manual; prefira o bloco guardado de `docs/MIGRATIONS_SUPABASE.md:26-56`.
- `data/supabase_schema.sql` é o snapshot de instalação nova; atualize junto.

## 3. Ferramenta no MCP

Caso real: `agenda_add_task` (`scripts/agenda-mcp.mjs`).

**Editar, nesta ordem:** `TABLES` (`:39-158`; tabela nova exige `userScoped`, `columns`, `writable`, `searchable`, com `writable` ⊆ `columns` e sem `user_id`) → `TOOLS` (`:369-502`; `name`, `description` > 10 chars, `inputSchema`; em escrita `confirm` em `properties` E `required`) → `case` em `callTool` (`:504-743`; escrita começa com `requireWrite(args.confirm)` `:355-365`, injeta `user_id` via `ENV_USER_ID || await resolveUserId()` `:587,705`, chama `rest(...)` e registra `appendLog({ action, table, id, fields })` `:597,619,660`) → teste em `tests/agenda-mcp.test.js` (incluir em `WRITE_TOOLS` `:14-20` ou `READ_TOOLS` `:22`) → `INSTRUCTIONS` (`:761-769`) e `docs/MCP.md:12-17`.

```js
// scripts/agenda-mcp.mjs:473-487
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
// scripts/agenda-mcp.mjs:698-716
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

**Invariantes do teste:** `writable` ⊆ `columns` (`:24-31`); `user_id` nunca gravável (`:33-37`); `WRITE_TOOLS` com `confirm` obrigatório (`:81-89`); `READ_TOOLS` sem `confirm` (`:91-98`); descrição > 10 e schema objeto (`:100-106`); `buildQuery` valida colunas e clampa `limit` em 500 (`:66-79`).

**Verificar:** `npm run test:file -- --test tests/agenda-mcp.test.js` e `npm run mcp:check` (smoke de leitura; exige `.env` com service_role).

**Armadilhas:**
- **O teste valida schema, não runtime.** Esquecer `requireWrite(args.confirm)` passa no teste e a ferramenta escreve sem confirmação (`confirm === true`).
- **`columns` é allowlist de query**: fora dela, filtro lança "Filtro inválido" (`:246-249`) e busca rejeita (`:568-571`). `searchable` ⊆ `columns`.
- **`routines` já inclui `order`** em `columns`/`writable` (`:81,84`), mas a base de produção pode não ter a coluna: o fallback está em `app/api/routines.ts:262-266`, não no MCP. Só adicione coluna nova após a migração aplicada em todo ambiente.
- **Não quebre o guard de import**: o servidor stdio só sobe via `IS_MAIN` (`:747,798`); mantenha `TABLES`, `TOOLS`, `callTool`, `tableDef`, `buildQuery` e `encodeFilter` exportados.
- **Escrita bypassa RLS** (service role): o escopo é só `scopedFilters` (`:323-328`) + `user_id` injetado — por isso `user_id` não é gravável.
- **Delete em notes cascateia filhos manualmente** até 20 níveis (`:629-650`); outras tabelas não têm cascata.
- **`INSTRUCTIONS` cita `AGENTS.md`** (`:424`), arquivo que não existe no repo; o schema real está no próprio `TABLES`. Não confie nessa referência.
- **`notes.columns` inclui `completed_at`** (`:49`), mas `writable` não; para escrever conclusão use `agenda_toggle_task`, que só envia `completed` (`:718-737`).

## 4. Rota

Caso real: `paginas` / `paginas/:pageId`.

**Criar/editar, nesta ordem:** `app/routes.ts` — dentro de `layout("routes/agenda-shell.tsx", [...])` se precisa dos providers (`:8-14`), ou no topo com providers próprios (`estatisticas`/`lunacoes`/`painel` `:15-17`); catch-all `*` por último (`:18`) → `app/routes/<nome>.tsx` (`meta()` + default; modelos `app/routes/pages.tsx:1-12`, com params `app/routes/project-detail.tsx:1-16`, redirect `app/routes/home.tsx:4-10`; rota top-level usa `app/routes/StandaloneShell.tsx`) → view em `app/routes/agenda/AgendaContent.tsx` (`activeTab: "calendar" | "pages" | "projects"`, `:12`) ou `app/components/<X>View/` se standalone (`StatisticsView`, `LunationsView`, `PainelView`) → helpers de navegação em `app/routes/agenda/navigation.ts:1-25`, testados em `tests/agenda-navigation.test.js:18-40`.

```ts
// app/routes.ts:8-14
layout("routes/agenda-shell.tsx", [
  route(":date", "routes/Agenda.tsx"),
  route("paginas", "routes/pages.tsx"),
  route("paginas/:pageId", "routes/page-detail.tsx"),
  route("projetos", "routes/projects.tsx"),
  route("projetos/:projectId", "routes/project-detail.tsx"),
]),
```

```tsx
// app/routes/pages.tsx:10-12 — rota fina inteira (meta() fica acima)
export default function PagesRoute() {
  return <AgendaContent activeTab="pages" />;
}
```

```tsx
// app/routes/page-detail.tsx:11-14
const { pageId } = useParams();
return <AgendaContent activeTab="pages" routePageId={pageId ?? null} />;
```

**Regra da rota fina:** sem `@api/client` (`check-arch.mjs:65-70`); chamar `@api/<entidade>` é permitido (`app/routes/agenda/useTaskInteractions.ts:4`), mas prefira mover para a feature; sem regra de negócio — vai para `features/<x>/domain` ou `app/routes/agenda/application/use-cases/*` (testados direto: `tests/agenda-task-use-cases.test.js:9-15`); providers ficam no layout (`app/routes/agenda-shell.tsx:6`).

**Verificar:** `npm run typecheck:fast` (roda typegen antes do tsc), `npm run check:arch`, `npm run test:file -- --test tests/agenda-navigation.test.js`.

**Armadilhas:**
- **Rota fora do layout não tem provider.** No topo, use `StandaloneFeatureProviders` de `app/routes/StandaloneShell.tsx:88-100` e, se precisar de stores de dados, monte-os como `app/routes/painel.tsx:30-44`; senão `useFeatureRuntime`/`useUiSettings` lançam.
- **`./+types/<rota>` só existe após o typegen** (`npm run typecheck`). Sem ele, `meta()` sem tipo (`pages.tsx:3`); com ele, `meta({ params }: Route.MetaArgs)` (`Agenda.tsx:6`).
- **`ssr: false`** (`react-router.config.ts:7`): use `clientLoader` como `home.tsx:4`, nunca loader de servidor.
- **Caminhos em `routes.ts` são relativos a `app/`** — `routes/pages.tsx`, sem prefixo `app/`. Rotas estáticas vencem a dinâmica; só o `*` precisa ser o último.
- **Contrato de shell**: `tests/auto-hide-bar.test.js:80-86` exige as duas `AutoHideBar` no `StandaloneShell.tsx` e que `estatisticas.tsx`, `lunacoes.tsx` e `painel.tsx` usem `StandaloneShell`.
- **Celebration pertence só à rota do dia** (`app/routes/Agenda.tsx:17-28`); não mova para o layout.

## Divergências entre `docs/ARCHITECTURE.md` e o código

1. **Mapa de `app/routes` incompleto (78-85)**: cita `Agenda.tsx`, `agenda-shell.tsx`, 3 arquivos de `agenda/` e `auth/*`; faltam `app/routes.ts`, `home.tsx`, `pages.tsx`, `page-detail.tsx`, `projects.tsx`, `project-detail.tsx`, `estatisticas.tsx`, `lunacoes.tsx`, `painel.tsx`, `StandaloneShell.tsx`, `404.tsx`, `useAgendaController.ts`, `useAgendaDataSources.ts`, entre outros.
2. **`SettingsProvider` "permanece como facade de compatibilidade para composicao" (118) não é usado**: existe em `app/features/settings/store/context.tsx:24` e é exportado (`app/features/index.ts:30`), mas nenhuma árvore o monta; `FeatureProviders.tsx:12,124` usa `UiSettingsProvider` + `DataMaintenanceProvider` direto.
3. **Padrão de store (181-192) não é universal**: `celebration` só tem `store/context.tsx`; `metas` tem `actions/reducer/selectors` mortos e usa `useState` (`app/features/metas/store/context.tsx:68`); `routines` usa `useState` (`app/features/routines/store/context.tsx:76`); `stats`, `lunations` e `notifications` não têm store.
4. **"Mapeamentos db row <-> dominio concentrados na camada API" (214) é violado**: há mapper de row em `app/features/metas/store/context.tsx:51`, `app/features/routines/store/context.tsx:60`, `app/features/pages/store/pageSyncService.ts:12` e `app/features/projects/store/projectSyncService.ts:12`.
5. **Regra de gesto (174) mira "`context.tsx`" genericamente**, mas `scripts/check-arch.mjs:98-106` só cobre `features/mobile/store/context.tsx`; qualquer outro context com matemática de toque inline passa.
6. **"Componentes de apresentação" (136-138) não é a realidade**: `app/components/CalendarView/CalendarView.tsx:14-15` chama `@api/notes` e `@api/seasons` direto; componentes também consomem stores via hooks (`MetasCarousel` usa `useMetas`). O script proíbe `@api/client` em components, não `@api/*`.
7. **"A superfície é sempre Cristal" (116) confunde nomes**: a superfície é `data-surface="glass"` (`app/root.tsx:42`; `docs/DESIGN.md:163`); `crystal` é um tema claro (`docs/DESIGN.md:189`).
8. **O doc não cita `app/routes.ts` como ponto de registro de rotas nem `domain/` como pasta padrão das features** — os dois são centrais no código atual.
9. **"Rota fina" (7, 122-125) é objetivo, não regra automatizada**: nenhum script verifica ausência de regra de negócio na rota; `check-arch.mjs:65-70` só bloqueia `@api/client`.
10. **`docs/ARCHITECTURE.md` não lista `app/routes/painel/` nem `app/routes/StandaloneShell.tsx`**, que hoje concentram a casca das rotas top-level — o mapa de `routes/` fica enganoso para quem adiciona rota.
