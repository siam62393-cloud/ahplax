-- AhplaX draft-only assessment readiness and score preview.
-- Apply after 0001_initial_schema.sql and 0002_dimension_evidence_link.sql.
-- This function never writes or publishes a score.

create or replace function public.ahplax_preview_assessment(p_assessment_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  a public.assessments%rowtype;
  dimension_count integer;
  valid_count integer;
  weight_total numeric;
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
      'dimension_count', 0,
      'evidence_coverage', 0
    );
  end if;

  select count(*),
         count(*) filter (
           where d.evidence_source_id is not null
             and e.status = 'verified'
             and e.project_id = a.project_id
         ),
         coalesce(sum(d.proposed_weight), 0),
         case when coalesce(sum(d.proposed_weight), 0) > 0
           then round(sum(d.score * d.proposed_weight) / sum(d.proposed_weight), 2)
           else null end
    into dimension_count, valid_count, weight_total, preview_score
    from public.assessment_dimensions d
    left join public.evidence_sources e on e.id = d.evidence_source_id
   where d.assessment_id = p_assessment_id
     and d.dimension_key in (
       'transparency','security_evidence','tokenomics',
       'team_verification','development_activity','documentation'
     )
     and d.score is not null;

  if dimension_count <> 6 or valid_count <> 6 then
    return jsonb_build_object(
      'ready', false,
      'reason', 'All six dimensions need a score and verified evidence from the same project.',
      'dimension_count', dimension_count,
      'evidence_coverage', round(valid_count::numeric / 6 * 100, 2)
    );
  end if;

  if weight_total <> 100 then
    return jsonb_build_object(
      'ready', false,
      'reason', 'The six dimension weights must total exactly 100%.',
      'dimension_count', dimension_count,
      'evidence_coverage', 100,
      'weight_total', weight_total
    );
  end if;

  if exists (
    select 1
      from public.assessment_dimensions d
     where d.assessment_id = p_assessment_id
       and (
         (d.dimension_key = 'transparency' and d.proposed_weight <> 20) or
         (d.dimension_key = 'security_evidence' and d.proposed_weight <> 20) or
         (d.dimension_key in ('tokenomics','team_verification','development_activity','documentation') and d.proposed_weight <> 15)
       )
  ) then
    return jsonb_build_object(
      'ready', false,
      'reason', 'Dimension weights do not match the current documented methodology.',
      'dimension_count', dimension_count,
      'evidence_coverage', 100
    );
  end if;

  return jsonb_build_object(
    'ready', true,
    'preview_score', preview_score,
    'evidence_coverage', 100,
    'dimension_count', 6,
    'weight_total', weight_total,
    'published', false,
    'notice', 'Draft-only preview. Not a certified rating or investment recommendation.'
  );
end;
$$;

revoke all on function public.ahplax_preview_assessment(uuid) from public;
grant execute on function public.ahplax_preview_assessment(uuid) to authenticated;
