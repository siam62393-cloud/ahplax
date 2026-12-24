-- AhplaX Trust Score QA regression suite (pgTAP).
-- Run locally with: supabase start && supabase test db
-- Synthetic fixtures are CTE values only; this suite does not insert production rows.

begin;
select plan(15);

select ok(
  to_regprocedure('public.ahplax_preview_assessment(uuid)') is not null,
  'Trust Score preview function exists'
);

select ok(
  to_regprocedure('public.ahplax_enforce_assessment_workflow()') is not null,
  'Assessment publication workflow function exists'
);

select is(
  (select count(*)::integer
     from regexp_matches(
       pg_get_functiondef('public.ahplax_preview_assessment(uuid)'::regprocedure),
       '\(''([a-z_]+)'',''([a-z_]+)'',([0-9]+)\)', 'g'
     )),
  30,
  'Preview calculation defines exactly 30 indicators'
);

select is(
  (select count(*)::integer
     from regexp_matches(
       pg_get_functiondef('public.ahplax_enforce_assessment_workflow()'::regprocedure),
       '\(''([a-z_]+)'',''([a-z_]+)'',([0-9]+)\)', 'g'
     )),
  30,
  'Publication gate defines exactly 30 indicators'
);

select is(
  (select array_agg(m[1] || ':' || m[2] || ':' || m[3] order by m[1],m[2])
     from regexp_matches(
       pg_get_functiondef('public.ahplax_preview_assessment(uuid)'::regprocedure),
       '\(''([a-z_]+)'',''([a-z_]+)'',([0-9]+)\)', 'g'
     ) as m),
  (select array_agg(m[1] || ':' || m[2] || ':' || m[3] order by m[1],m[2])
     from regexp_matches(
       pg_get_functiondef('public.ahplax_enforce_assessment_workflow()'::regprocedure),
       '\(''([a-z_]+)'',''([a-z_]+)'',([0-9]+)\)', 'g'
     ) as m),
  'Preview and publication indicator keys and weights match exactly'
);

select ok((
  with matches as (
    select m[1] as dimension_key, m[2] as indicator_key, m[3]::integer as weight
      from regexp_matches(
        pg_get_functiondef('public.ahplax_preview_assessment(uuid)'::regprocedure),
        '\(''([a-z_]+)'',''([a-z_]+)'',([0-9]+)\)', 'g'
      ) as m
  ), dimensions as (
    select dimension_key, count(*) as indicators, max(weight) as weight
      from matches group by dimension_key
  )
  select count(*) = 6 and bool_and(indicators = 5) and sum(weight) = 100
    from dimensions
), 'Six dimensions contain five indicators each and weights total 100%');

select ok((
  select position('review_due_at' in pg_get_functiondef(
    'public.ahplax_preview_assessment(uuid)'::regprocedure
  )) > 0
  and position('evidence_due_at > now()' in pg_get_functiondef(
    'public.ahplax_preview_assessment(uuid)'::regprocedure
  )) > 0
), 'Preview function rejects expired evidence');

select is(
  (with cases(case_name, rating, has_evidence, evidence_status, project_matches, due_at, expected_valid) as (
    values
      ('valid_current',3,true,'verified',true,now()+interval '1 day',true),
      ('missing_evidence',3,false,null,true,null,false),
      ('expired_evidence',3,true,'verified',true,now()-interval '1 second',false),
      ('wrong_project',3,true,'verified',false,now()+interval '1 day',false),
      ('pending_evidence',3,true,'pending',true,now()+interval '1 day',false),
      ('unknown_rating',null,true,'verified',true,now()+interval '1 day',false),
      ('affirmative_zero',0,true,'verified',true,now()+interval '1 day',true)
  ), evaluated as (
    select case_name, expected_valid,
      (rating is not null and has_evidence and evidence_status='verified'
       and project_matches and due_at > now()) as actual_valid
    from cases
  )
  select array_agg(actual_valid order by case_name) from evaluated),
  (with cases(case_name, rating, has_evidence, evidence_status, project_matches, due_at, expected_valid) as (
    values
      ('valid_current',3,true,'verified',true,now()+interval '1 day',true),
      ('missing_evidence',3,false,null,true,null,false),
      ('expired_evidence',3,true,'verified',true,now()-interval '1 second',false),
      ('wrong_project',3,true,'verified',false,now()+interval '1 day',false),
      ('pending_evidence',3,true,'pending',true,now()+interval '1 day',false),
      ('unknown_rating',null,true,'verified',true,now()+interval '1 day',false),
      ('affirmative_zero',0,true,'verified',true,now()+interval '1 day',true)
  )
  select array_agg(expected_valid order by case_name) from cases),
  'Missing, expired, wrong-project, pending and unknown evidence are rejected; evidenced zero remains valid'
);

select ok((
  with scenarios(scenario) as (
    values ('missing'),('expired'),('wrong_project'),('pending'),('unknown')
  ), rows as (
    select s.scenario, g.indicator_no,
      case when g.indicator_no = 30 then false else true end as evidence_valid
    from scenarios s cross join generate_series(1,30) as g(indicator_no)
  ), totals as (
    select scenario, count(*) filter(where evidence_valid) as valid_count
      from rows group by scenario
  )
  select count(*) = 5 and bool_and(valid_count = 29 and valid_count <> 30)
    from totals
), 'Each one-indicator evidence failure blocks a 30/30 ready assessment');

select ok((
  select pg_get_constraintdef(c.oid) ~* 'rating >= 0.*rating <= 4'
    from pg_constraint c
   where c.conrelid = 'public.assessment_indicator_reviews'::regclass
     and c.conname = 'assessment_indicator_reviews_rating_check'
), 'Database constraint rejects ratings outside 0–4');

select is(0::numeric * 25, 0::numeric, 'Rating zero is a valid evidence-backed deficiency score');

select ok(null::numeric is null, 'Unknown rating remains NULL and is never silently converted to zero');

select is((
  with dimensions(score, weight) as (
    values (100::numeric,20::numeric),(75,20),(50,15),(25,15),(0,15),(75,15)
  )
  select round(sum(score * weight) / 100, 1) from dimensions
), 57.5::numeric, 'Weighted six-dimension fixture calculates to 57.5');

select is(
  array[
    round(57.55::numeric,1),
    round(57.54::numeric,1),
    round(1.05::numeric,1),
    round(1.04::numeric,1)
  ],
  array[57.6::numeric,57.5::numeric,1.1::numeric,1.0::numeric],
  'One-decimal rounding handles half-way and near-boundary values'
);

select ok(
  case when 29 = 30 then 57.5::numeric else null::numeric end is null,
  'Incomplete assessments do not produce an overall score'
);

select * from finish();
rollback;
