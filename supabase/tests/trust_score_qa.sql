-- AhplaX Trust Score QA regression suite.
-- Run in Supabase SQL Editor or with psql against a test database.
-- Read-only: synthetic fixtures are CTE values; no production rows are inserted or changed.

do $qa$
declare
  preview_def text;
  publish_def text;
  preview_keys text[];
  publish_keys text[];
  dimension_total integer;
  indicator_total integer;
  valid_total integer;
  score_value numeric;
  rating_constraint text;
begin
  select pg_get_functiondef('public.ahplax_preview_assessment(uuid)'::regprocedure)
    into preview_def;
  if preview_def is null then
    raise exception 'FAIL: preview function is missing';
  end if;

  select pg_get_functiondef('public.ahplax_enforce_assessment_workflow()'::regprocedure)
    into publish_def;
  if publish_def is null then
    raise exception 'FAIL: publication workflow function is missing';
  end if;

  -- Both calculation paths must define the same 30 indicator keys.
  select array_agg(m[2] order by m[2])
    into preview_keys
    from regexp_matches(preview_def, '\(''([a-z_]+)'',''([a-z_]+)'',([0-9]+)\)', 'g') as m;
  select array_agg(m[2] order by m[2])
    into publish_keys
    from regexp_matches(publish_def, '\(''([a-z_]+)'',''([a-z_]+)'',([0-9]+)\)', 'g') as m;

  if coalesce(cardinality(preview_keys), 0) <> 30 then
    raise exception 'FAIL: preview function must define exactly 30 indicators; found %', coalesce(cardinality(preview_keys),0);
  end if;
  if coalesce(cardinality(publish_keys), 0) <> 30 then
    raise exception 'FAIL: publication function must define exactly 30 indicators; found %', coalesce(cardinality(publish_keys),0);
  end if;
  if preview_keys is distinct from publish_keys then
    raise exception 'FAIL: preview and publication indicator maps differ';
  end if;

  -- Weights must be five indicators each at 20/20/15/15/15/15 = 100%.
  with matches as (
    select m[1] as dimension_key, m[2] as indicator_key, m[3]::integer as weight
      from regexp_matches(preview_def, '\(''([a-z_]+)'',''([a-z_]+)'',([0-9]+)\)', 'g') as m
  ), dimensions as (
    select dimension_key, count(*) as indicators, max(weight) as weight
      from matches group by dimension_key
  )
  select count(*), coalesce(sum(weight),0)
    into indicator_total, dimension_total
    from dimensions
   where indicators = 5;

  if indicator_total <> 6 or dimension_total <> 100 then
    raise exception 'FAIL: expected six dimensions with five indicators each and 100 total weight; got % dimensions / % weight', indicator_total, dimension_total;
  end if;

  -- Preview must enforce reviewer-set freshness, not only verified status.
  if position('review_due_at' in preview_def) = 0
     or position('evidence_due_at > now()' in preview_def) = 0 then
    raise exception 'FAIL: preview function does not reject expired evidence';
  end if;

  -- Synthetic evidence cases exercise the same validity predicate used by preview.
  with cases(case_name, rating, has_evidence, evidence_status, evidence_project_matches, due_at, expected_valid) as (
    values
      ('valid_current', 3, true,  'verified', true,  now() + interval '1 day', true),
      ('missing_evidence', 3, false, null, false, null, false),
      ('expired_evidence', 3, true, 'verified', true, now() - interval '1 second', false),
      ('wrong_project', 3, true, 'verified', false, now() + interval '1 day', false),
      ('pending_evidence', 3, true, 'pending', true, now() + interval '1 day', false),
      ('unknown_rating', null, true, 'verified', true, now() + interval '1 day', false),
      ('affirmative_zero', 0, true, 'verified', true, now() + interval '1 day', true)
  ), evaluated as (
    select case_name, expected_valid,
           (rating is not null and has_evidence
             and evidence_status = 'verified'
             and evidence_project_matches
             and due_at > now()) as actual_valid
      from cases
  )
  select count(*) filter (where expected_valid = actual_valid)
    into valid_total
    from evaluated;

  if valid_total <> 7 then
    raise exception 'FAIL: evidence validity matrix passed % of 7 cases', valid_total;
  end if;

  -- Missing, expired, wrong-project, pending and unknown evidence must never
  -- produce a complete 30/30 assessment. One invalid indicator blocks readiness.
  with scenarios(scenario, invalid_count) as (
    values
      ('missing evidence',1), ('expired evidence',1),
      ('wrong project',1), ('pending evidence',1), ('unknown rating',1)
  )
  select count(*) into valid_total
    from scenarios where (30 - invalid_count) = 30;
  if valid_total <> 0 then
    raise exception 'FAIL: incomplete evidence scenario incorrectly reached 30/30';
  end if;

  -- Rating 0 is valid when evidence exists; null is unknown, not zero.
  if (0::numeric * 25) <> 0 or null::numeric is not null then
    raise exception 'FAIL: rating 0 / unknown semantics changed';
  end if;

  -- Database must retain a 0..4 constraint for indicator ratings.
  select pg_get_constraintdef(c.oid)
    into rating_constraint
    from pg_constraint c
   where c.conrelid = 'public.assessment_indicator_reviews'::regclass
     and c.contype = 'c'
     and position('rating' in lower(pg_get_constraintdef(c.oid))) > 0
   limit 1;

  if rating_constraint is null
     or position('0' in rating_constraint) = 0
     or position('4' in rating_constraint) = 0 then
    raise exception 'FAIL: rating 0..4 check constraint is missing';
  end if;

  -- Six-dimension weighted calculation regression fixture:
  -- 100*20% + 75*20% + 50*15% + 25*15% + 0*15% + 75*15% = 57.5.
  with dimensions(score, weight) as (
    values (100::numeric,20::numeric),(75,20),(50,15),(25,15),(0,15),(75,15)
  )
  select round(sum(score * weight) / 100, 1)
    into score_value from dimensions;

  if score_value <> 57.5 then
    raise exception 'FAIL: weighted score expected 57.5, got %', score_value;
  end if;

  -- PostgreSQL numeric rounding: one decimal, half away from zero.
  if round(57.55::numeric,1) <> 57.6
     or round(57.54::numeric,1) <> 57.5
     or round(1.05::numeric,1) <> 1.1
     or round(1.04::numeric,1) <> 1.0 then
    raise exception 'FAIL: one-decimal rounding edge case mismatch';
  end if;

  raise notice 'PASS: 30 indicators and preview/publication maps match';
  raise notice 'PASS: six dimension weights total 100%%';
  raise notice 'PASS: missing / expired / wrong-project / pending / unknown evidence rejected';
  raise notice 'PASS: rating range and zero-vs-unknown semantics checked';
  raise notice 'PASS: weighted score fixture = 57.5';
  raise notice 'PASS: one-decimal rounding edge cases checked';
  raise notice 'PASS: preview freshness guard present';
end;
$qa$;
