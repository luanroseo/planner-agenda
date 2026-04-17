-- Rode no SQL Editor se o schema antigo não tinha planner_meta.
-- Não insere linha aqui: o app grava meta após o primeiro seed ou ao detectar dados existentes.

create table if not exists public.planner_meta (
  id smallint primary key default 1 constraint planner_meta_singleton check (id = 1),
  created_at timestamptz not null default now()
);

alter table public.planner_meta enable row level security;

create policy "anon_all_planner_meta" on public.planner_meta for all to anon using (true) with check (true);
