-- AhplaX Methodology v1.0: indicator-level evidence reviews and strict draft preview.
-- Adds 30 separately reviewable indicators. This migration does not publish any score.

create table if not exists public.assessment_indicator_reviews (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  dimension_key text not null check (dimension_key in (
    'transparency','security_evidence','tokenomics',
    'team_verification','development_activity','documentation'
  )),
  indicator_key text not null,
  indicator_name text not null,
  rating smallint null check (rating is null or rating between 0 and 4),
  evidence_source_id uuid null references public.evidence_sources(id) on delete restrict,
  rationale text not null check (length(trim(rationale)) > 0),
  evidence_summary text,
  reviewer_id uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (assessment_id, indicator_key),
  constraint indicator_rating_requires_evidence
    check (rating is null or evidence_source_id is not null)
);

create index if not exists indicator_reviews_assessment_dimension_idx
  on public.assessment_indicator_reviews(assessment_id, dimension_key);

alter table public.assessment_indicator_reviews enable row level security;
revoke all on public.assessment_indicator_reviews from public, anon;
grant select, insert, update, delete on public.assessment_indicator_reviews to authenticated;

drop policy if exists "Staff manage indicator reviews" on public.assessment_indicator_reviews;
create policy "Staff manage indicator reviews"
  on public.assessment_indicator_reviews
  for all to authenticated
  using (public.ahplax_is_staff())
  with check (public.ahplax_is_staff());

create or replace function public.ahplax_validate_indicator_review()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  project_id uuid;
  assessment_state public.assessment_status;
  evidence_project uuid;
  evidence_state public.evidence_status;
begin
  if auth.uid() is null then
    raise exception 'A signed-in staff reviewer is required.';
  end if;

  select a.project_id, a.status
    into project_id, assessment_state
    from public.assessments a
   where a.id = new.assessment_id;

  if not found then
    raise exception 'Assessment not found.';
  end if;
  if assessment_state <> 'draft' then
    raise exception 'Indicator reviews can only be changed on draft assessments.';
  end if;

  if new.rating is not null and new.evidence_source_id is null then
    raise exception 'A rated indicator requires a verified evidence source.';
  end if;

  if new.evidence_source_id is not null then
    select e.project_id, e.status
      into evidence_project, evidence_state
      from public.evidence_sources e
     where e.id = new.evidence_source_id;

    if evidence_state is distinct from 'verified'::public.evidence_status then
      raise exception 'Indicator evidence must be verified.';
    end if;
    if evidence_project is distinct from project_id then
      raise exception 'Indicator evidence must belong to the same project as the assessment.';
    end if;
  end if;

  new.reviewer_id := auth.uid();
  new.reviewed_at := now();
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists validate_indicator_review on public.assessment_indicator_reviews;
create trigger validate_indicator_review
before insert or update on public.assessment_indicator_reviews
for each row execute procedure public.ahplax_validate_indicator_review();

create or replace function public.ahplax_preview_assessment(p_assessment_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  a public.assessments%rowtype;
  indicator_count integer := 0;
  valid_count integer := 0;
  dimension_count integer := 0;
  preview_score numeric;
begin
  if not public.ahplax_is_admin() then
    raise exception 'Administrator access required.';
  end if;

  select * into a
    from public.assessments
   where id = p_assessment_id;

  if not found then
    raise exception 'Assessment not found.';
  end if;

  if a.status <> 'draft' then
    return jsonb_build_object(
      'ready', false,
      'reason', 'Only draft assessments can be previewed.',
      'indicator_count', 0,
      'dimension_count', 0,
      'evidence_coverage', 0,
      'published', false
    );
  end if;

  with required(dimension_key, indicator_key, weight) as (
    values
      ('transparency','transparency_disclosures',20),
      ('transparency','transparency_governance',20),
      ('transparency','transparency_treasury',20),
      ('transparency','transparency_incidents',20),
      ('transparency','transparency_consistency',20),
      ('security_evidence','security_independent_review',20),
      ('security_evidence','security_remediation',20),
      ('security_evidence','security_privileged_controls',20),
      ('security_evidence','security_operations',20),
      ('security_evidence','security_deployment_verification',20),
      ('tokenomics','tokenomics_supply',15),
      ('tokenomics','tokenomics_allocation',15),
      ('tokenomics','tokenomics_utility',15),
      ('tokenomics','tokenomics_distribution',15),
      ('tokenomics','tokenomics_resilience',15),
      ('team_verification','team_roles',15),
      ('team_verification','team_experience',15),
      ('team_verification','team_continuity',15),
      ('team_verification','team_accountability',15),
      ('team_verification','team_conflicts',15),
      ('development_activity','development_repository',15),
      ('development_activity','development_maintenance',15),
      ('development_activity','development_releases',15),
      ('development_activity','development_engineering',15),
      ('development_activity','development_issue_response',15),
      ('documentation','documentation_architecture',15),
      ('documentation','documentation_operations',15),
      ('documentation','documentation_developer',15),
      ('documentation','documentation_risks',15),
      ('documentation','documentation_maintenance',15)
  ),
  joined as (
    select r.dimension_key, r.indicator_key, r.weight,
           v.rating, v.evidence_source_id,
           e.status as evidence_status, e.project_id as evidence_project
      from required r
      left join public.assessment_indicator_reviews v
        on v.assessment_id = p_assessment_id
       and v.indicator_key = r.indicator_key
       and v.dimension_key = r.dimension_key
      left join public.evidence_sources e
        on e.id = v.evidence_source_id
  ),
  dimension_scores as (
    select dimension_key, max(weight) as weight,
           count(*) filter (
             where rating is not null
               and evidence_source_id is not null
               and evidence_status = 'verified'
               and evidence_project = a.project_id
           ) as completed,
           avg(rating::numeric * 25) as score
      from joined
     group by dimension_key
  )
  select
    (select count(*) from joined where rating is not null),
    (select count(*) from joined where rating is not null
      and evidence_source_id is not null
      and evidence_status = 'verified'
      and evidence_project = a.project_id),
    (select count(*) from dimension_scores where completed = 5),
    (select round(sum(score * weight) / 100, 1)
       from dimension_scores where completed = 5)
  into indicator_count, valid_count, dimension_count, preview_score;

  if indicator_count <> 30 or valid_count <> 30 or dimension_count <> 6 then
    return jsonb_build_object(
      'ready', false,
      'reason', 'All 30 indicators need a 0–4 rating and verified evidence from the same project. Unknown indicators cannot be used for an overall score.',
      'indicator_count', indicator_count,
      'dimension_count', dimension_count,
      'evidence_coverage', round(valid_count::numeric / 30 * 100, 1),
      'published', false
    );
  end if;

  return jsonb_build_object(
    'ready', true,
    'preview_score', preview_score,
    'indicator_count', 30,
    'dimension_count', 6,
    'evidence_coverage', 100,
    'published', false,
    'notice', 'Internal draft preview only. Independent review and approval are still required; this is not a published or certified rating.'
  );
end;
$$;

revoke all on function public.ahplax_preview_assessment(uuid) from public, anon;
grant execute on function public.ahplax_preview_assessment(uuid) to authenticated;
