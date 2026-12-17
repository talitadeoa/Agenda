# SQL para colar no Supabase

Execute no **Supabase → SQL Editor** (`https://supabase.com/dashboard/project/_/sql`).
Pode rodar os blocos na ordem. Todos são idempotentes: se já existir, não quebram nem
sobrescrevem uma ordem já personalizada.

---

## 1. Fixar páginas no topo

Necessário para o botão de fixar/desafixar página funcionar em produção.

```sql
alter table public.pages
  add column if not exists pinned boolean not null default false;
```

---

## 2. Ordenar tarefas (notas do dia)

O app usa `notes."order"` para o arrastar-e-soltar das tarefas. Este bloco garante a
coluna, cria o índice de leitura e só preenche a ordem das notas antigas se a coluna
ainda não existia (assim não mexe em ordens já personalizadas).

```sql
do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'notes'
      and column_name = 'order'
  ) then
    alter table public.notes
      add column "order" integer default 0;

    with ranked as (
      select id,
             row_number() over (
               partition by user_id, date
               order by created_at, id
             ) - 1 as rn
      from public.notes
    )
    update public.notes n
    set "order" = ranked.rn
    from ranked
    where ranked.id = n.id;
  end if;
end $$;

create index if not exists idx_notes_user_date_order
  on public.notes (user_id, date, "order");
```

> `notes."order"` já vem no schema base. Se a sua base já tem a coluna, o bloco só
> tenta criar o índice e não altera nenhuma ordem existente.

---

## 3. Ordenar rotinas (se você também chama rotinas de “tarefas”)

Necessário para o arrastar-e-soltar da tela de rotinas.

```sql
do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'routines'
      and column_name = 'order'
  ) then
    alter table public.routines
      add column "order" integer not null default 0;

    with ranked as (
      select id,
             row_number() over (
               partition by user_id
               order by created_at, id
             ) - 1 as rn
      from public.routines
    )
    update public.routines r
    set "order" = ranked.rn
    from ranked
    where ranked.id = r.id;
  end if;
end $$;
```

---

## 4. Guardar quando a tarefa foi concluída

Necessário para as estatísticas saberem a data/hora da conclusão (e para o app
registrar `completed_at`).

```sql
-- Conclusão com data/hora nas notas do dia
alter table public.notes
  add column if not exists completed_at timestamp with time zone;

-- Conclusão com data/hora nas pendências
alter table public.backlog
  add column if not exists completed_at timestamp with time zone;
```

> Notas e pendências já concluídas antes desta migração ficam com `completed_at`
> vazio (`null`); passam a ter data quando forem desmarcadas e marcadas de novo.

---

## 5. Subtarefas nas pendências

Necessário para uma tarefa com subtarefas ir para Pendências (e voltar) sem perder
as subtarefas.

```sql
-- Subtarefas da pendência, guardadas junto do item
alter table public.backlog
  add column if not exists subtasks jsonb default '[]'::jsonb;

update public.backlog set subtasks = '[]'::jsonb where subtasks is null;
```

---

## 6. Subtarefas nas notas do dia

Necessário para subtarefas e para as ocorrências de rotina (que apontam para a nota
pai via `parent_id`). **Sem esta coluna o §7 falha** (`column parent_id does not
exist`).

```sql
-- Hierarquia das notas: subtarefas e ocorrências de rotina apontam para a nota pai
alter table public.notes
  add column if not exists parent_id uuid references public.notes(id) on delete cascade;

create index if not exists idx_notes_parent_id
  on public.notes (parent_id);
```

---

## 7. Uma ocorrência de rotina por dia

O app gera ids determinísticos (rotina + dia) para as ocorrências, mas o banco é a
última linha de defesa: um cliente antigo (aba aberta, app desatualizado, MCP)
ainda poderia inserir a segunda ocorrência da mesma rotina no mesmo dia.

O bloco abaixo limpa as duplicatas que já existem (mantém a ocorrência com texto e
mais subtarefas, apaga as demais com as subtarefas) e cria o índice único parcial.
Rode com a versão nova do app publicada ou logo antes do deploy.

```sql
-- 1) Limpeza das duplicatas existentes
do $$
declare
  dup record;
begin
  for dup in
    select user_id, date, routine_id
    from public.notes
    where routine_id is not null
      and parent_id is null
    group by user_id, date, routine_id
    having count(*) > 1
  loop
    with ranked as (
      select n.id,
             row_number() over (
               order by
                 (coalesce(trim(n.text), '') <> '') desc,
                 (select count(*) from public.notes c where c.parent_id = n.id) desc,
                 n.created_at asc,
                 n.id asc
             ) as rn
      from public.notes n
      where n.user_id = dup.user_id
        and n.date = dup.date
        and n.routine_id = dup.routine_id
        and n.parent_id is null
    )
    delete from public.notes
    where id in (select id from ranked where rn > 1)
       or parent_id in (select id from ranked where rn > 1);
  end loop;
end $$;

-- 2) Garantia: no máximo uma tarefa-pai de rotina por (usuário, dia, rotina)
create unique index if not exists uq_notes_routine_occurrence
  on public.notes (user_id, date, routine_id)
  where routine_id is not null
    and parent_id is null;
```

> Arquivo equivalente: `data/routine_occurrence_unique_migration.sql`.

---

## 8. Humor do dia + histórico

Necessário para o seletor de humor do dia no menu do usuário (registro do dia
com emoji + nota opcional e histórico de cada humor registrado).

```sql
-- Registro atual do dia: um por usuário + data (o app faz upsert por esse par)
create table if not exists public.day_moods (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  date date not null,
  emoji text not null default '',
  note text not null default '',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create unique index if not exists day_moods_user_date_key
  on public.day_moods (user_id, date);

alter table public.day_moods enable row level security;

create policy "Users can CRUD own day moods" on public.day_moods
  for all using (auth.uid() = user_id);

-- Histórico append-only: uma linha por humor registrado, com data/horário
create table if not exists public.day_mood_history (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  date date not null,
  emoji text not null,
  note text not null default '',
  selected_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.day_mood_history enable row level security;

create policy "Users can CRUD own day mood history" on public.day_mood_history
  for all using (auth.uid() = user_id);

create index if not exists idx_day_mood_history_user_date
  on public.day_mood_history (user_id, date, selected_at desc);
```

> O arquivo `data/day_mood_migration.sql` traz o mesmo bloco já idempotente
> (com `drop policy if exists`) e adiciona as tabelas ao Realtime.

---

## 9. Onboarding de boas-vindas

**Necessário** para as boas-vindas serem inseridas uma única vez por device. Sem
esta tabela o app não consegue marcar `welcome_inserted_at`, e cada abertura do
dia do primeiro acesso reinseria o bloco de notas de boas-vindas (bug das
boas-vindas duplicadas).

```sql
create table if not exists public.welcome_onboarding (
  user_id uuid not null references auth.users (id) on delete cascade,
  device_type text not null check (device_type in ('desktop', 'mobile')),
  first_seen_date date not null,
  first_seen_at timestamp with time zone not null default timezone('utc'::text, now()),
  welcome_inserted_at timestamp with time zone null,
  welcome_version text not null default 'v1',
  created_at timestamp with time zone not null default timezone('utc'::text, now()),
  updated_at timestamp with time zone not null default timezone('utc'::text, now()),
  primary key (user_id, device_type)
);

alter table public.welcome_onboarding enable row level security;

drop policy if exists "Users can CRUD own welcome onboarding state"
  on public.welcome_onboarding;

create policy "Users can CRUD own welcome onboarding state"
  on public.welcome_onboarding
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
```

> O arquivo `data/welcome_onboarding_migration.sql` traz o mesmo bloco.
> Confira com `select * from public.welcome_onboarding;` — se der
> `PGRST205`/`relation does not exist`, rode este bloco.

Para marcar como já inserido um dia que ficou com o bloco pendente (evita
reinserção após rodar o bloco acima):

```sql
insert into public.welcome_onboarding
  (user_id, device_type, first_seen_date, first_seen_at, welcome_inserted_at)
values ('<SEU_USER_ID>', 'desktop', '2026-11-24', now(), now())
on conflict (user_id, device_type) do update
  set welcome_inserted_at = excluded.welcome_inserted_at;
```

---

## 10. Horário dos blocos (Time Blocking)

Necessário para a visualização Time Blocking: cada tarefa guarda o início e o
término do bloco no próprio registro de `notes` (não há segunda estrutura de
dados). Tarefas sem horário continuam funcionando normalmente.

```sql
-- Horário do bloco de tempo (nullable: tarefa sem horário)
alter table public.notes
  add column if not exists start_time time;

alter table public.notes
  add column if not exists end_time time;

create index if not exists idx_notes_user_date_start_time
  on public.notes (user_id, date, start_time);
```

> O arquivo `data/time_blocking_migration.sql` traz o mesmo bloco já idempotente.
> Sem essas colunas o app funciona, mas as colunas de horário ficam vazias ao
> recarregar (erro de leitura em `notes`).

---

---

## 11. Projetos

Necessário para a aba **Projetos**. As tarefas do projeto continuam sendo itens
do backlog (`backlog.project_id`), então o progresso é derivado e nada duplica
a lista de pendências.

```sql
create table if not exists public.projects (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  name text not null default 'Novo projeto',
  description text not null default '',
  area text not null default '',
  color integer not null default 0,
  archived boolean not null default false,
  "order" integer not null default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_projects_user_order
  on public.projects (user_id, "order");

alter table public.projects enable row level security;

drop policy if exists "Users can CRUD own projects" on public.projects;
create policy "Users can CRUD own projects" on public.projects
  for all using (auth.uid() = user_id);

alter table public.backlog add column if not exists project_id uuid;
create index if not exists idx_backlog_project_id on public.backlog (project_id);

alter table public.backlog add column if not exists section text;
```

> O arquivo `data/projects_migration.sql` traz o mesmo bloco já idempotente,
> incluindo a publicação no realtime.

---

## 12. Vínculo de nota com projeto e ordem das tarefas

Necessário para os follow-ups da feature **Projetos**: a nota do dia pode
apontar o projeto dono (`notes.project_id`) e o item do backlog que a originou
(`notes.source_id`); as tarefas de um projeto guardam a ordem manual em
`backlog."order"`.

```sql
alter table public.notes add column if not exists project_id uuid;
alter table public.notes add column if not exists source_id uuid;

create index if not exists idx_notes_project_id on public.notes (project_id);
create index if not exists idx_notes_source_id on public.notes (source_id);

alter table public.backlog add column if not exists "order" integer not null default 0;
```

> O arquivo `data/notes_project_link_migration.sql` traz o mesmo bloco já
> idempotente, com a consulta de conferência.

Verificação:

```sql
select table_name, column_name, data_type, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('notes', 'backlog')
  and column_name in ('project_id', 'source_id', 'order')
order by table_name, column_name;
```

Esperado: `notes.project_id` e `notes.source_id` (uuid) e
`backlog."order"` (integer, default `0`).

---

## 13. Capa do projeto (link de imagem)

A foto do projeto exibida no card de Projetos do painel é um link http(s)
salvo em `projects.image_url`. Vazio mantém a capa gerada pela cor.

```sql
alter table public.projects
  add column if not exists image_url text not null default '';
```

> O arquivo `data/projects_image_url_migration.sql` traz o mesmo bloco já
> idempotente, com a consulta de conferência.

Esperado: `projects.image_url` (`text`, default `''`, `not null`).

---

## 14. Conferir se ficou tudo certo

Rode esta consulta; ela deve retornar as colunas `pages.pinned`, `notes.order`,
`routines.order`, `notes.completed_at`, `backlog.completed_at` e
`backlog.subtasks`:

```sql
select table_name, column_name, data_type, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('pages', 'notes', 'routines', 'backlog')
  and column_name in ('pinned', 'order', 'completed_at', 'subtasks', 'start_time', 'end_time')
order by table_name, column_name;
```
Resultado esperado:

| table_name | column_name | data_type | column_default |
| --- | --- | --- | --- |
| backlog | completed_at | timestamp with time zone | (vazio) |
| backlog | subtasks | jsonb | '[]'::jsonb |
| notes | completed_at | timestamp with time zone | (vazio) |
| notes | order | integer | 0 |
| notes | start_time | time without time zone | (vazio) |
| notes | end_time | time without time zone | (vazio) |
| pages | pinned | boolean | false |
| routines | order | integer | 0 |

E o índice único da ocorrência de rotina:

```sql
select indexname, indexdef
from pg_indexes
where tablename = 'notes'
  and indexname = 'uq_notes_routine_occurrence';
```

As tabelas de humor podem ser conferidas com:

```sql
select table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name in ('day_moods', 'day_mood_history')
order by table_name, column_name;
```

Esperado: `day_moods` com `id, user_id, date, emoji, note, created_at,
updated_at` e `day_mood_history` com `id, user_id, date, emoji, note,
selected_at`.

E a tabela de onboarding de boas-vindas:

```sql
select column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name = 'welcome_onboarding'
order by ordinal_position;
```

Esperado: `welcome_onboarding` com `user_id, device_type, first_seen_date,
first_seen_at, welcome_inserted_at, welcome_version, created_at, updated_at`.

A tabela de projetos:

```sql
select column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name = 'projects'
order by ordinal_position;
```

Esperado: `id, user_id, name, description, area, color, archived, order,
created_at, updated_at`.

---

## Ordem de execução resumida

1. Bloco 1 — `pages.pinned` (fixar páginas no topo).
2. Bloco 2 — `notes."order"` (ordenar tarefas do dia).
3. Bloco 3 — `routines."order"` (ordenar rotinas, se usar).
4. Bloco 4 — `completed_at` em `notes` e `backlog`.
5. Bloco 5 — `backlog.subtasks` (subtarefas das pendências).
6. Bloco 6 — `notes.parent_id` (subtarefas e ocorrências de rotina).
7. Bloco 7 — ocorrência única de rotina por dia (limpeza + índice único).
8. Bloco 8 — `day_moods` e `day_mood_history` (humor do dia + histórico).
9. Bloco 9 — `welcome_onboarding` (boas-vindas uma única vez por device).
10. Bloco 10 — `notes.start_time` / `notes.end_time` (time blocking).
11. Bloco 11 — `projects` + `backlog.project_id` / `backlog.section` (projetos).
12. Bloco 12 — `notes.project_id` / `notes.source_id` + `backlog."order"` (vínculo de nota e ordem das tarefas).
13. Bloco 13 — conferência.

Depois disso, pode publicar/deployar a versão do app que tem o botão de fixar página.
