-- Keep draft Trust Score previews consistent with the evidence freshness gates.
-- A verified source is usable only while its reviewer-set deadline is in the future.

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
           e.status as evidence_status,
           e.project_id as evidence_project,
           e.review_due_at as evidence_due_at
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
               and evidence_due_at > now()
           ) as completed,
           avg(rating::numeric * 25) as score
      from joined
     group by dimension_key
  )
  select
    (select count(*) from joined where rating is not null),
    (select count(*) from joined
      where rating is not null
        and evidence_source_id is not null
        and evidence_status = 'verified'
        and evidence_project = a.project_id
        and evidence_due_at > now()),
    (select count(*) from dimension_scores where completed = 5),
    (select round(sum(score * weight) / 100, 1)
       from dimension_scores where completed = 5)
  into indicator_count, valid_count, dimension_count, preview_score;

  if indicator_count <> 30 or valid_count <> 30 or dimension_count <> 6 then
    return jsonb_build_object(
      'ready', false,
      'reason', 'All 30 indicators need a 0–4 rating and verified, current evidence from the same project. Unknown or expired evidence cannot be used for an overall score.',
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
