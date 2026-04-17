-- Planner Equipes — schema completo (Auth + RLS).
-- Authentication: habilite Email no Supabase (Authentication → Providers → Email).
-- Para testes rápidos: Authentication → Providers → desligue "Confirm email".

create extension if not exists "pgcrypto";

-- Perfis ligados ao auth.users. O primeiro usuário vira master; demais, user.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text not null,
  role text not null check (role in ('master', 'user')) default 'user',
  created_at timestamptz not null default now()
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text
);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  name text not null,
  role text not null check (role in ('manager', 'member')),
  user_id uuid references auth.users (id) on delete set null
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

create table if not exists public.planner_meta (
  id smallint primary key default 1 constraint planner_meta_singleton check (id = 1),
  created_at timestamptz not null default now()
);

create index if not exists idx_members_team on public.members (team_id);
create index if not exists idx_members_user_id on public.members (user_id);
create index if not exists idx_assignments_team on public.assignments (team_id);
create index if not exists idx_completions_assignment on public.completions (assignment_id);
create index if not exists idx_completions_member on public.completions (member_id);

-- Quem é master (ignora RLS ao avaliar).
create or replace function public.is_master ()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.role = 'master' from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

-- Cria profile ao registrar; primeiro cadastro = master.
create or replace function public.handle_new_user ()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    case
      when exists (select 1 from public.profiles) then 'user'
      else 'master'
    end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user ();

alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.members enable row level security;
alter table public.assignments enable row level security;
alter table public.completions enable row level security;
alter table public.planner_meta enable row level security;

-- Remover políticas antigas (anon), se existirem
drop policy if exists "anon_all_teams" on public.teams;
drop policy if exists "anon_all_members" on public.members;
drop policy if exists "anon_all_assignments" on public.assignments;
drop policy if exists "anon_all_completions" on public.completions;
drop policy if exists "anon_all_planner_meta" on public.planner_meta;

drop policy if exists "profiles_select" on public.profiles;
drop policy if exists "profiles_update_self" on public.profiles;
drop policy if exists "profiles_update_master" on public.profiles;
drop policy if exists "teams_master_all" on public.teams;
drop policy if exists "teams_member_select" on public.teams;
drop policy if exists "members_master_all" on public.members;
drop policy if exists "members_peer_select" on public.members;
drop policy if exists "assignments_master_all" on public.assignments;
drop policy if exists "assignments_member_select" on public.assignments;
drop policy if exists "completions_master_all" on public.completions;
drop policy if exists "completions_member_select" on public.completions;
drop policy if exists "completions_member_insert" on public.completions;
drop policy if exists "planner_meta_select" on public.planner_meta;
drop policy if exists "planner_meta_insert_bootstrap" on public.planner_meta;
drop policy if exists "planner_meta_master_write" on public.planner_meta;
drop policy if exists "planner_meta_master_update" on public.planner_meta;
drop policy if exists "planner_meta_master_delete" on public.planner_meta;

-- profiles
create policy "profiles_select" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_master ());

create policy "profiles_update_self" on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "profiles_update_master" on public.profiles for update to authenticated
  using (public.is_master ())
  with check (public.is_master ());

-- teams
create policy "teams_master_all" on public.teams for all to authenticated
  using (public.is_master ())
  with check (public.is_master ());

create policy "teams_member_select" on public.teams for select to authenticated
  using (
    exists (
      select 1
      from public.members m
      where m.team_id = teams.id
        and m.user_id = (select auth.uid())
    )
  );

-- members
create policy "members_master_all" on public.members for all to authenticated
  using (public.is_master ())
  with check (public.is_master ());

create policy "members_peer_select" on public.members for select to authenticated
  using (
    exists (
      select 1
      from public.members m
      where m.team_id = members.team_id
        and m.user_id = (select auth.uid())
    )
  );

-- assignments
create policy "assignments_master_all" on public.assignments for all to authenticated
  using (public.is_master ())
  with check (public.is_master ());

create policy "assignments_member_select" on public.assignments for select to authenticated
  using (
    exists (
      select 1
      from public.members m
      where m.team_id = assignments.team_id
        and m.user_id = (select auth.uid())
    )
  );

-- completions
create policy "completions_master_all" on public.completions for all to authenticated
  using (public.is_master ())
  with check (public.is_master ());

create policy "completions_member_select" on public.completions for select to authenticated
  using (
    exists (
      select 1
      from public.assignments a
      join public.members m on m.team_id = a.team_id
      where a.id = completions.assignment_id
        and m.user_id = (select auth.uid())
    )
  );

create policy "completions_member_insert" on public.completions for insert to authenticated
  with check (
    exists (
      select 1
      from public.members m
      where m.id = completions.member_id
        and m.user_id = (select auth.uid())
    )
  );

-- planner_meta
create policy "planner_meta_select" on public.planner_meta for select to authenticated
  using (true);

create policy "planner_meta_insert_bootstrap" on public.planner_meta for insert to authenticated
  with check (
    id = 1
    and exists (select 1 from public.teams limit 1)
    and not exists (select 1 from public.planner_meta pm where pm.id = 1)
  );

create policy "planner_meta_master_write" on public.planner_meta for insert to authenticated
  with check (public.is_master ());

create policy "planner_meta_master_update" on public.planner_meta for update to authenticated
  using (public.is_master ())
  with check (public.is_master ());

create policy "planner_meta_master_delete" on public.planner_meta for delete to authenticated
  using (public.is_master ());
