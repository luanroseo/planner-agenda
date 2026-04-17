-- Rode no SQL Editor se o carregamento falhar com RLS em planner_meta
-- (ex.: equipe sem master ainda, ou meta vazio com teams já populados).

drop policy if exists "planner_meta_insert_bootstrap" on public.planner_meta;

create policy "planner_meta_insert_bootstrap" on public.planner_meta for insert to authenticated
  with check (
    id = 1
    and exists (select 1 from public.teams limit 1)
    and not exists (select 1 from public.planner_meta pm where pm.id = 1)
  );
