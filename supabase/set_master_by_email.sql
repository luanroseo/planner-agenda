-- =============================================================================
-- 1) DIAGNÓSTICO (rode primeiro; confira se o e-mail e o project batem com o .env)
-- =============================================================================
-- Deve retornar 1 linha com o mesmo id em ambas as consultas:

select id, email, created_at
from auth.users
where lower(coalesce(email, '')) = lower('luan.roseo@704apps.com.br');

select p.*
from public.profiles p
join auth.users u on u.id = p.id
where lower(coalesce(u.email, '')) = lower('luan.roseo@704apps.com.br');

-- Se a 1ª query tiver linha e a 2ª NÃO: o trigger não rodou (usuário criado antes do trigger).
-- Use o bloco UPSERT abaixo.

-- Se a 2ª query mostrar role = 'master' mas o app ainda diz "equipe":
-- o app provavelmente usa outro projeto Supabase (outra URL/chave no Vercel/.env).

-- =============================================================================
-- 2) UPSERT: cria perfil se faltar OU força master (rode no SQL Editor)
-- =============================================================================

insert into public.profiles (id, email, display_name, role)
select
  u.id,
  u.email,
  coalesce(
    u.raw_user_meta_data->>'full_name',
    split_part(coalesce(u.email, 'user'), '@', 1)
  ),
  'master'
from auth.users u
where lower(coalesce(u.email, '')) = lower('luan.roseo@704apps.com.br')
on conflict (id) do update set
  role = 'master',
  email = excluded.email;

-- Confirme:
-- select id, email, role from public.profiles
-- where id = (select id from auth.users where lower(email) = lower('luan.roseo@704apps.com.br'));
