-- Migração: de anon aberto → Auth + RLS + perfis.
-- Faça backup. Rode depois de criar usuários de teste ou em projeto novo use schema.sql completo.

-- 1) Tabela profiles + trigger (se ainda não existirem)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text not null,
  role text not null check (role in ('master', 'user')) default 'user',
  created_at timestamptz not null default now()
);

alter table public.members
  add column if not exists user_id uuid references auth.users (id) on delete set null;

create index if not exists idx_members_user_id on public.members (user_id);

-- (Cole aqui o restante de supabase/schema.sql a partir de is_master(), handle_new_user, RLS e policies,
-- ou execute o arquivo schema.sql inteiro num projeto vazio.)
