-- ============================================================================
-- Ocorrência única de rotina por dia
--
-- Uma rotina só pode virar UMA tarefa por dia. O app já gera ids
-- determinísticos (rotina + dia) e reconcilia pela chave natural, mas o banco é
-- a última linha de defesa: com este índice parcial, nem um cliente antigo
-- (aba aberta, app desatualizado, MCP) consegue inserir a segunda ocorrência.
--
-- Idempotente. Rode a limpeza antes de criar o índice.
-- ============================================================================

-- 1) Limpeza: se já existem duplicatas, mantém a ocorrência "melhor" de cada
--    (user_id, date, routine_id) e apaga as demais junto com as subtarefas.
--    Critério: prefere a que tem texto, depois a que tem mais subtarefas e,
--    por fim, a mais antiga (created_at/id).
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

-- 2) Garantia: no máximo uma tarefa-pai de rotina por (usuário, dia, rotina).
create unique index if not exists uq_notes_routine_occurrence
  on public.notes (user_id, date, routine_id)
  where routine_id is not null
    and parent_id is null;

-- 3) Conferência: deve voltar vazio.
-- select user_id, date, routine_id, count(*)
-- from public.notes
-- where routine_id is not null and parent_id is null
-- group by 1, 2, 3
-- having count(*) > 1;
