-- Isolate the reviewer invitation test endpoint from production invitation counters.
create table if not exists private.reviewer_invite_test_rate_limits (
  admin_id uuid not null,
  test_run_id uuid not null,
  window_start timestamptz not null,
  request_count integer not null check (request_count > 0),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (admin_id, test_run_id)
);

create index if not exists reviewer_invite_test_rate_limits_created_at_idx
  on private.reviewer_invite_test_rate_limits (created_at);

revoke all on table private.reviewer_invite_test_rate_limits from public, anon, authenticated, service_role;

create or replace function public.consume_reviewer_invite_test_rate_limit(
  p_admin_id uuid,
  p_test_run_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window_start timestamptz;
  v_count integer;
  v_active_runs integer;
  v_run_exists boolean;
  v_retry_after integer;
begin
  if p_admin_id is null or p_test_run_id is null then
    raise exception 'admin id and test run id are required';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('reviewer-invite-test:' || p_admin_id::text, 0)
  );

  delete from private.reviewer_invite_test_rate_limits
  where created_at < clock_timestamp() - interval '24 hours';

  select exists (
    select 1
    from private.reviewer_invite_test_rate_limits
    where admin_id = p_admin_id and test_run_id = p_test_run_id
  ) into v_run_exists;

  select count(*)::integer
  into v_active_runs
  from private.reviewer_invite_test_rate_limits
  where admin_id = p_admin_id
    and created_at >= clock_timestamp() - interval '24 hours';

  if not v_run_exists and v_active_runs >= 20 then
    return jsonb_build_object(
      'allowed', false,
      'limit', 5,
      'remaining', 0,
      'retry_after_seconds', 86400,
      'reason', 'daily_test_run_limit'
    );
  end if;

  v_window_start := to_timestamp(
    floor(extract(epoch from clock_timestamp()) / 900) * 900
  );

  insert into private.reviewer_invite_test_rate_limits as test_limits
    (admin_id, test_run_id, window_start, request_count)
  values
    (p_admin_id, p_test_run_id, v_window_start, 1)
  on conflict (admin_id, test_run_id)
  do update set
    request_count = case
      when test_limits.window_start = excluded.window_start
        then test_limits.request_count + 1
      else 1
    end,
    window_start = excluded.window_start,
    updated_at = clock_timestamp()
  returning request_count into v_count;

  v_retry_after := greatest(
    1,
    ceil(extract(epoch from (v_window_start + interval '15 minutes' - clock_timestamp())))::integer
  );

  return jsonb_build_object(
    'allowed', v_count <= 5,
    'limit', 5,
    'remaining', greatest(0, 5 - v_count),
    'retry_after_seconds', case when v_count > 5 then v_retry_after else 0 end,
    'reason', case when v_count > 5 then 'test_run_rate_limit' else null end
  );
end;
$$;

revoke execute on function public.consume_reviewer_invite_test_rate_limit(uuid, uuid) from public, anon, authenticated;
grant execute on function public.consume_reviewer_invite_test_rate_limit(uuid, uuid) to service_role;
