-- Atomic, per-admin fixed-window rate limit for reviewer invitations.
create schema if not exists private;

create table if not exists private.reviewer_invite_rate_limits (
  admin_id uuid not null,
  window_start timestamptz not null,
  request_count integer not null check (request_count > 0),
  primary key (admin_id, window_start)
);

revoke all on table private.reviewer_invite_rate_limits from public, anon, authenticated, service_role;

create or replace function public.consume_reviewer_invite_rate_limit(p_admin_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window_start timestamptz;
  v_count integer;
  v_retry_after integer;
begin
  if p_admin_id is null then
    raise exception 'admin id is required';
  end if;

  v_window_start := to_timestamp(
    floor(extract(epoch from clock_timestamp()) / 900) * 900
  );

  insert into private.reviewer_invite_rate_limits as limits
    (admin_id, window_start, request_count)
  values
    (p_admin_id, v_window_start, 1)
  on conflict (admin_id, window_start)
  do update set request_count = limits.request_count + 1
  returning request_count into v_count;

  v_retry_after := greatest(
    1,
    ceil(extract(epoch from (v_window_start + interval '15 minutes' - clock_timestamp())))::integer
  );

  return jsonb_build_object(
    'allowed', v_count <= 5,
    'limit', 5,
    'remaining', greatest(0, 5 - v_count),
    'retry_after_seconds', case when v_count > 5 then v_retry_after else 0 end
  );
end;
$$;

revoke execute on function public.consume_reviewer_invite_rate_limit(uuid) from public, anon, authenticated;
grant execute on function public.consume_reviewer_invite_rate_limit(uuid) to service_role;
