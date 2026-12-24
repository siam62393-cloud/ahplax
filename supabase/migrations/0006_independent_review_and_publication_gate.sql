-- AhplaX: independent review, Research Lead sign-off, and publication gate.
-- Append-only approvals; no public score can be published without both distinct approvals.

create table if not exists public.research_lead_assignments (
  user_id uuid primary key references auth.users(id) on delete cascade,
  assigned_by uuid not null references auth.users(id),
  assigned_at timestamptz not null default now()
);

alter table public.research_lead_assignments enable row level security;
revoke all on public.research_lead_assignments from public, anon;
grant select, insert, delete on public.research_lead_assignments to authenticated;

drop policy if exists "Admins manage research lead assignments" on public.research_lead_assignments;
create policy "Admins manage research lead assignments"
  on public.research_lead_assignments for all to authenticated
  using (public.ahplax_is_admin())
  with check (public.ahplax_is_admin());

drop policy if exists "Assigned research leads read own assignment" on public.research_lead_assignments;
create policy "Assigned research leads read own assignment"
  on public.research_lead_assignments for select to authenticated
  using (user_id = (select auth.uid()));

create table if not exists public.assessment_approvals (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  approval_stage text not null check (approval_stage in ('independent_review','research_lead')),
  decision text not null check (decision in ('approved','rejected')),
  approver_id uuid not null references auth.users(id),
  comments text not null check (length(trim(comments)) > 0),
  created_at timestamptz not null default now(),
  unique (assessment_id, approval_stage, approver_id)
);

create index if not exists assessment_approvals_assessment_idx
  on public.assessment_approvals(assessment_id, created_at);

alter table public.assessment_approvals enable row level security;
revoke all on public.assessment_approvals from public, anon;
grant select, insert on public.assessment_approvals to authenticated;

drop policy if exists "Staff read assessment approvals" on public.assessment_approvals;
create policy "Staff read assessment approvals"
  on public.assessment_approvals for select to authenticated
  using (public.ahplax_is_staff());

drop policy if exists "Staff submit assessment approvals" on public.assessment_approvals;
create policy "Staff submit assessment approvals"
  on public.assessment_approvals for insert to authenticated
  with check (public.ahplax_is_staff());

create or replace function public.ahplax_validate_assessment_approval()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_assessment_status text;
  v_prepared_by uuid;
  v_role public.ahplax_role;
begin
  if auth.uid() is null then
    raise exception 'A signed-in reviewer is required.';
  end if;

  select a.status::text, a.prepared_by
    into v_assessment_status, v_prepared_by
    from public.assessments a
   where a.id = new.assessment_id;

  if not found or v_assessment_status <> 'in_review' then
    raise exception 'Only assessments in independent review can receive approvals.';
  end if;

  if v_prepared_by = auth.uid() then
    raise exception 'The researcher who prepared this assessment cannot approve it.';
  end if;

  select p.role into v_role
    from public.profiles p
   where p.id = auth.uid();

  if new.approval_stage = 'independent_review'
     and v_role not in ('reviewer'::public.ahplax_role, 'admin'::public.ahplax_role) then
    raise exception 'Independent review requires a reviewer or administrator account.';
  end if;

  if new.approval_stage = 'research_lead'
     and not exists (
       select 1 from public.research_lead_assignments r
        where r.user_id = auth.uid()
     ) then
    raise exception 'This account is not assigned as an AhplaX Research Lead.';
  end if;

  if exists (
    select 1 from public.assessment_approvals x
     where x.assessment_id = new.assessment_id
       and x.approver_id = auth.uid()
       and x.approval_stage <> new.approval_stage
  ) then
    raise exception 'The same person cannot fill both approval stages.';
  end if;

  new.approver_id := auth.uid();
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists validate_assessment_approval on public.assessment_approvals;
create trigger validate_assessment_approval
before insert on public.assessment_approvals
for each row execute procedure public.ahplax_validate_assessment_approval();

create or replace function public.ahplax_block_approval_mutation()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  raise exception 'Approval records are immutable. Create a new assessment version to correct a rejected review.';
end;
$$;

drop trigger if exists block_assessment_approval_mutation on public.assessment_approvals;
create trigger block_assessment_approval_mutation
before update or delete on public.assessment_approvals
for each row execute procedure public.ahplax_block_approval_mutation();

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
  if new.status = old.status then
    return new;
  end if;

  if old.status = 'draft' and new.status = 'in_review' then
    if new.methodology_version <> '1.0' then
      raise exception 'Only Trust Score Methodology version 1.0 can enter the approval workflow.';
    end if;

    with required(dimension_key, indicator_key, weight) as (
      values
        ('transparency','transparency_disclosures',20),('transparency','transparency_governance',20),('transparency','transparency_treasury',20),('transparency','transparency_incidents',20),('transparency','transparency_consistency',20),
        ('security_evidence','security_independent_review',20),('security_evidence','security_remediation',20),('security_evidence','security_privileged_controls',20),('security_evidence','security_operations',20),('security_evidence','security_deployment_verification',20),
        ('tokenomics','tokenomics_supply',15),('tokenomics','tokenomics_allocation',15),('tokenomics','tokenomics_utility',15),('tokenomics','tokenomics_distribution',15),('tokenomics','tokenomics_resilience',15),
        ('team_verification','team_roles',15),('team_verification','team_experience',15),('team_verification','team_continuity',15),('team_verification','team_accountability',15),('team_verification','team_conflicts',15),
        ('development_activity','development_repository',15),('development_activity','development_maintenance',15),('development_activity','development_releases',15),('development_activity','development_engineering',15),('development_activity','development_issue_response',15),
        ('documentation','documentation_architecture',15),('documentation','documentation_operations',15),('documentation','documentation_developer',15),('documentation','documentation_risks',15),('documentation','documentation_maintenance',15)
    )
    select count(*)
      into v_valid_indicators
      from required r
      join public.assessment_indicator_reviews v
        on v.assessment_id = new.id
       and v.dimension_key = r.dimension_key
       and v.indicator_key = r.indicator_key
       and v.rating is not null
      join public.evidence_sources e
        on e.id = v.evidence_source_id
       and e.status = 'verified'
       and e.project_id = new.project_id;

    if v_valid_indicators <> 30 then
      raise exception 'Cannot submit for review: all 30 methodology v1.0 indicators need ratings and verified same-project evidence. Complete: %/30.', v_valid_indicators;
    end if;

    new.updated_at := now();
    return new;
  end if;

  if old.status = 'in_review' and new.status = 'published' then
    if not public.ahplax_is_admin() then
      raise exception 'Only an administrator can publish an approved assessment.';
    end if;

    if not exists (
      select 1 from public.projects p
       where p.id = new.project_id and p.status = 'published'
    ) then
      raise exception 'The project itself must be published before its assessment.';
    end if;

    select count(*), min(approver_id)
      into v_independent_count, v_independent_approver
      from public.assessment_approvals
     where assessment_id = new.id
       and approval_stage = 'independent_review'
       and decision = 'approved';

    select count(*), min(approver_id)
      into v_lead_count, v_lead_approver
      from public.assessment_approvals
     where assessment_id = new.id
       and approval_stage = 'research_lead'
       and decision = 'approved';

    if v_independent_count <> 1 or v_lead_count <> 1 then
      raise exception 'Publication requires exactly one independent reviewer approval and one Research Lead approval.';
    end if;

    if v_independent_approver = v_lead_approver or
       v_independent_approver = new.prepared_by or
       v_lead_approver = new.prepared_by then
      raise exception 'The researcher and the two approval roles must be three distinct people.';
    end if;

    if exists (
      select 1 from public.assessment_approvals
       where assessment_id = new.id and decision = 'rejected'
    ) then
      raise exception 'This assessment version has a rejected approval. Create a new assessment version after addressing the feedback.';
    end if;

    if exists (
      select 1 from public.risk_findings
       where assessment_id = new.id
         and severity::text = 'critical'
         and status::text = 'open'
    ) then
      raise exception 'An unresolved critical risk blocks publication.';
    end if;

    with required(dimension_key, indicator_key, weight) as (
      values
        ('transparency','transparency_disclosures',20),('transparency','transparency_governance',20),('transparency','transparency_treasury',20),('transparency','transparency_incidents',20),('transparency','transparency_consistency',20),
        ('security_evidence','security_independent_review',20),('security_evidence','security_remediation',20),('security_evidence','security_privileged_controls',20),('security_evidence','security_operations',20),('security_evidence','security_deployment_verification',20),
        ('tokenomics','tokenomics_supply',15),('tokenomics','tokenomics_allocation',15),('tokenomics','tokenomics_utility',15),('tokenomics','tokenomics_distribution',15),('tokenomics','tokenomics_resilience',15),
        ('team_verification','team_roles',15),('team_verification','team_experience',15),('team_verification','team_continuity',15),('team_verification','team_accountability',15),('team_verification','team_conflicts',15),
        ('development_activity','development_repository',15),('development_activity','development_maintenance',15),('development_activity','development_releases',15),('development_activity','development_engineering',15),('development_activity','development_issue_response',15),
        ('documentation','documentation_architecture',15),('documentation','documentation_operations',15),('documentation','documentation_developer',15),('documentation','documentation_risks',15),('documentation','documentation_maintenance',15)
    ), scored as (
      select r.dimension_key, max(r.weight) as weight, avg(v.rating::numeric * 25) as dimension_score,
             count(*) as completed
        from required r
        join public.assessment_indicator_reviews v
          on v.assessment_id = new.id
         and v.dimension_key = r.dimension_key
         and v.indicator_key = r.indicator_key
         and v.rating is not null
        join public.evidence_sources e
          on e.id = v.evidence_source_id
         and e.status = 'verified'
         and e.project_id = new.project_id
       group by r.dimension_key
    )
    select round(sum(dimension_score * weight) / 100, 1), sum(completed)::integer
      into v_preview_score, v_valid_indicators
      from scored;

    if v_valid_indicators <> 30 or v_preview_score is null then
      raise exception 'The final score could not be calculated from all 30 verified indicators.';
    end if;

    new.overall_score := v_preview_score;
    new.evidence_coverage := 100;
    new.reviewed_by := v_lead_approver;
    new.published_at := now();
    new.last_verified_at := now();
    new.updated_at := now();
    return new;
  end if;

  if old.status = 'published' and new.status = 'withdrawn' then
    new.updated_at := now();
    return new;
  end if;

  raise exception 'Invalid assessment status transition: % to %.', old.status, new.status;
end;
$$;

drop trigger if exists enforce_assessment_workflow on public.assessments;
create trigger enforce_assessment_workflow
before update of status on public.assessments
for each row execute procedure public.ahplax_enforce_assessment_workflow();

revoke all on function public.ahplax_validate_assessment_approval() from public, anon, authenticated;
revoke all on function public.ahplax_block_approval_mutation() from public, anon, authenticated;
revoke all on function public.ahplax_enforce_assessment_workflow() from public, anon, authenticated;
