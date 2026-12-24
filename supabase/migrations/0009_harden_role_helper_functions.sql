-- Harden role helpers: keep SECURITY DEFINER logic in a non-exposed schema.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.ahplax_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.profiles p
     where p.id = (select auth.uid())
       and p.role = 'admin'::public.ahplax_role
  );
$$;

create or replace function private.ahplax_is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.profiles p
     where p.id = (select auth.uid())
       and p.role in ('reviewer'::public.ahplax_role,'admin'::public.ahplax_role)
  );
$$;

revoke all on function private.ahplax_is_admin() from public, anon, authenticated;
revoke all on function private.ahplax_is_staff() from public, anon, authenticated;
grant execute on function private.ahplax_is_admin() to authenticated;
grant execute on function private.ahplax_is_staff() to authenticated;

create or replace function public.ahplax_is_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.ahplax_is_admin();
$$;

create or replace function public.ahplax_is_staff()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.ahplax_is_staff();
$$;

revoke all on function public.ahplax_is_admin() from public, anon, authenticated;
revoke all on function public.ahplax_is_staff() from public, anon, authenticated;
grant execute on function public.ahplax_is_admin() to authenticated;
grant execute on function public.ahplax_is_staff() to authenticated;

-- Trigger helpers are not client RPCs. Guard optional helpers because a clean
-- Supabase local stack does not install the dashboard-only rls_auto_enable().
do $ahplax$
begin
  if to_regprocedure('public.ahplax_create_profile()') is not null then
    execute 'revoke all on function public.ahplax_create_profile() from public, anon, authenticated';
  end if;
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end;
$ahplax$;
