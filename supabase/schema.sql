-- Planner Equipes — execute no SQL Editor do Supabase (nova base vazia ou reset).
-- Depois: Project Settings → API copie Project URL e anon/public key para o .env do front.

create extension if not exists "pgcrypto";

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text
);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  name text not null,
  role text not null check (role in ('manager', 'member'))
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  title text not null,
  description text not null default '',
  recurrence text not null check (recurrence in ('once', 'daily', 'count')),
  total_occurrences int,
  once_date text,
  assignee_ids uuid[] not null default '{}',
  deadline_time text not null,
  window_start_minutes int,
  created_at timestamptz not null default now(),
  active boolean not null default true
);

create table if not exists public.completions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  date_key text not null,
  completed_at timestamptz not null default now()
);

create index if not exists idx_members_team on public.members (team_id);
create index if not exists idx_assignments_team on public.assignments (team_id);
create index if not exists idx_completions_assignment on public.completions (assignment_id);
create index if not exists idx_completions_member on public.completions (member_id);

-- Impede reaplicar o seed de exemplo a cada F5 quando o usuário apaga tudo.
create table if not exists public.planner_meta (
  id smallint primary key default 1 constraint planner_meta_singleton check (id = 1),
  created_at timestamptz not null default now()
);

alter table public.planner_meta enable row level security;

alter table public.teams enable row level security;
alter table public.members enable row level security;
alter table public.assignments enable row level security;
alter table public.completions enable row level security;

-- A chave anon fica exposta no bundle do front: qualquer um com a URL do projeto pode ler/escrever.
-- Use só em piloto interno; para produção pública, troque por Auth + políticas por usuário/organização.
create policy "anon_all_teams" on public.teams for all to anon using (true) with check (true);
create policy "anon_all_members" on public.members for all to anon using (true) with check (true);
create policy "anon_all_assignments" on public.assignments for all to anon using (true) with check (true);
create policy "anon_all_completions" on public.completions for all to anon using (true) with check (true);
create policy "anon_all_planner_meta" on public.planner_meta for all to anon using (true) with check (true);
