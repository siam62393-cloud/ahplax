-- Fix UUID aggregation in the publication gate and allow admins to manage staff roles safely.

create or replace function public.ahplax_enforce_assessment_workflow()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_valid_indicators integer := 0;
  v_preview_score numeric;
  v_independent_approver uuid;
  v_lead_approver uuid;
  v_independent_count integer := 0;
  v_lead_count integer := 0;
begin
  if new.status = old.status then return new; end if;

  if old.status = 'draft' and new.status = 'in_review' then
    if new.methodology_version <> '1.0' then
      raise exception 'Only Trust Score Methodology version 1.0 can enter the approval workflow.';
    end if;
    with required(dimension_key,indicator_key) as (
      values
        ('transparency','transparency_disclosures'),('transparency','transparency_governance'),('transparency','transparency_treasury'),('transparency','transparency_incidents'),('transparency','transparency_consistency'),
        ('security_evidence','security_independent_review'),('security_evidence','security_remediation'),('security_evidence','security_privileged_controls'),('security_evidence','security_operations'),('security_evidence','security_deployment_verification'),
        ('tokenomics','tokenomics_supply'),('tokenomics','tokenomics_allocation'),('tokenomics','tokenomics_utility'),('tokenomics','tokenomics_distribution'),('tokenomics','tokenomics_resilience'),
        ('team_verification','team_roles'),('team_verification','team_experience'),('team_verification','team_continuity'),('team_verification','team_accountability'),('team_verification','team_conflicts'),
        ('development_activity','development_repository'),('development_activity','development_maintenance'),('development_activity','development_releases'),('development_activity','development_engineering'),('development_activity','development_issue_response'),
        ('documentation','documentation_architecture'),('documentation','documentation_operations'),('documentation','documentation_developer'),('documentation','documentation_risks'),('documentation','documentation_maintenance')
    )
    select count(*) into v_valid_indicators
    from required r
    join public.assessment_indicator_reviews v
      on v.assessment_id=new.id and v.dimension_key=r.dimension_key and v.indicator_key=r.indicator_key and v.rating is not null
    join public.evidence_sources e
      on e.id=v.evidence_source_id and e.status='verified' and e.project_id=new.project_id;
    if v_valid_indicators <> 30 then
      raise exception 'Cannot submit for review: all 30 methodology v1.0 indicators need ratings and verified same-project evidence. Complete: %/30.',v_valid_indicators;
    end if;
    new.updated_at:=now();
    return new;
  end if;

  if old.status='in_review' and new.status='published' then
    if not public.ahplax_is_admin() then raise exception 'Only an administrator can publish an approved assessment.'; end if;
    if not exists(select 1 from public.projects p where p.id=new.project_id and p.status='published') then
      raise exception 'The project itself must be published before its assessment.';
    end if;

    select count(*),(array_agg(approver_id))[1]
      into v_independent_count,v_independent_approver
      from public.assessment_approvals
     where assessment_id=new.id and approval_stage='independent_review' and decision='approved';

    select count(*),(array_agg(approver_id))[1]
      into v_lead_count,v_lead_approver
      from public.assessment_approvals
     where assessment_id=new.id and approval_stage='research_lead' and decision='approved';

    if v_independent_count<>1 or v_lead_count<>1 then
      raise exception 'Publication requires exactly one independent reviewer approval and one Research Lead approval.';
    end if;
    if v_independent_approver=v_lead_approver or v_independent_approver=new.prepared_by or v_lead_approver=new.prepared_by then
      raise exception 'The researcher and the two approval roles must be three distinct people.';
    end if;
    if exists(select 1 from public.assessment_approvals where assessment_id=new.id and decision='rejected') then
      raise exception 'This assessment version has a rejected approval. Create a new assessment version after addressing the feedback.';
    end if;
    if exists(select 1 from public.risk_findings where assessment_id=new.id and severity::text='critical' and status::text='open') then
      raise exception 'An unresolved critical risk blocks publication.';
    end if;

    with required(dimension_key,indicator_key,weight) as (
      values
        ('transparency','transparency_disclosures',20),('transparency','transparency_governance',20),('transparency','transparency_treasury',20),('transparency','transparency_incidents',20),('transparency','transparency_consistency',20),
        ('security_evidence','security_independent_review',20),('security_evidence','security_remediation',20),('security_evidence','security_privileged_controls',20),('security_evidence','security_operations',20),('security_evidence','security_deployment_verification',20),
        ('tokenomics','tokenomics_supply',15),('tokenomics','tokenomics_allocation',15),('tokenomics','tokenomics_utility',15),('tokenomics','tokenomics_distribution',15),('tokenomics','tokenomics_resilience',15),
        ('team_verification','team_roles',15),('team_verification','team_experience',15),('team_verification','team_continuity',15),('team_verification','team_accountability',15),('team_verification','team_conflicts',15),
        ('development_activity','development_repository',15),('development_activity','development_maintenance',15),('development_activity','development_releases',15),('development_activity','development_engineering',15),('development_activity','development_issue_response',15),
        ('documentation','documentation_architecture',15),('documentation','documentation_operations',15),('documentation','documentation_developer',15),('documentation','documentation_risks',15),('documentation','documentation_maintenance',15)
    ), scored as (
      select r.dimension_key,max(r.weight) weight,avg(v.rating::numeric*25) dimension_score,count(*) completed
      from required r
      join public.assessment_indicator_reviews v on v.assessment_id=new.id and v.dimension_key=r.dimension_key and v.indicator_key=r.indicator_key and v.rating is not null
      join public.evidence_sources e on e.id=v.evidence_source_id and e.status='verified' and e.project_id=new.project_id
      group by r.dimension_key
    )
    select round(sum(dimension_score*weight)/100,1),sum(completed)::integer
      into v_preview_score,v_valid_indicators from scored;
    if v_valid_indicators<>30 or v_preview_score is null then raise exception 'The final score could not be calculated from all 30 verified indicators.'; end if;

    new.overall_score:=v_preview_score;
    new.evidence_coverage:=100;
    new.reviewed_by:=v_lead_approver;
    new.published_at:=now();
    new.last_verified_at:=now();
    new.updated_at:=now();
    return new;
  end if;

  if old.status='published' and new.status='withdrawn' then new.updated_at:=now(); return new; end if;
  raise exception 'Invalid assessment status transition: % to %.',old.status,new.status;
end;
$$;

drop policy if exists "Admins update profiles" on public.profiles;
create policy "Admins update profiles"
  on public.profiles for update to authenticated
  using (public.ahplax_is_admin())
  with check (public.ahplax_is_admin());
grant update on public.profiles to authenticated;
