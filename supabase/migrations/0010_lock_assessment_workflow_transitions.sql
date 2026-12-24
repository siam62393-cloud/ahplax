-- Close direct-insert and post-review mutation paths around assessment publication.

create or replace function public.ahplax_require_draft_assessment_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null or new.prepared_by is distinct from auth.uid() then
    raise exception 'An authenticated staff member must be recorded as the assessment preparer.';
  end if;
  if new.status <> 'draft' then
    raise exception 'New assessments must start as drafts. Use the gated review workflow.';
  end if;
  if new.overall_score is not null or new.evidence_coverage is not null
     or new.reviewed_by is not null or new.published_at is not null then
    raise exception 'A new draft cannot contain a score or publication metadata.';
  end if;
  return new;
end;
$$;

drop trigger if exists require_draft_assessment_insert on public.assessments;
create trigger require_draft_assessment_insert
before insert on public.assessments
for each row execute procedure public.ahplax_require_draft_assessment_insert();

create or replace function public.ahplax_guard_assessment_updates()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.status = 'draft' and new.status = 'draft' then
    return new;
  end if;

  if old.status = 'draft' and new.status = 'in_review' then
    if (to_jsonb(new) - array['status','updated_at'])
       is distinct from
       (to_jsonb(old) - array['status','updated_at']) then
      raise exception 'Assessment content and preparer are locked when submitting for review.';
    end if;
    return new;
  end if;

  if old.status = 'in_review' and new.status = 'published' then
    if (to_jsonb(new) - array['status','updated_at','overall_score','evidence_coverage','reviewed_by','published_at','last_verified_at'])
       is distinct from
       (to_jsonb(old) - array['status','updated_at','overall_score','evidence_coverage','reviewed_by','published_at','last_verified_at']) then
      raise exception 'Assessment content cannot be changed during publication. The database calculates publication metadata.';
    end if;
    return new;
  end if;

  if old.status = 'published' and new.status = 'withdrawn' then
    if (to_jsonb(new) - array['status','updated_at'])
       is distinct from
       (to_jsonb(old) - array['status','updated_at']) then
      raise exception 'Published assessment content is immutable; only withdrawal is allowed.';
    end if;
    return new;
  end if;

  raise exception 'Assessment content is locked in status %; create a new version for changes.', old.status;
end;
$$;

drop trigger if exists a_guard_assessment_updates on public.assessments;
create trigger a_guard_assessment_updates
before update on public.assessments
for each row execute procedure public.ahplax_guard_assessment_updates();

create or replace function public.ahplax_recheck_approval_roles()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_independent uuid;
  v_lead uuid;
begin
  if old.status = 'in_review' and new.status = 'published' then
    select approver_id into v_independent
      from public.assessment_approvals
     where assessment_id = new.id
       and approval_stage = 'independent_review'
       and decision = 'approved';

    select approver_id into v_lead
      from public.assessment_approvals
     where assessment_id = new.id
       and approval_stage = 'research_lead'
       and decision = 'approved';

    if not exists (
      select 1 from public.profiles p
       where p.id = v_independent
         and p.role in ('reviewer'::public.ahplax_role,'admin'::public.ahplax_role)
    ) then
      raise exception 'The independent reviewer must still hold reviewer or administrator access.';
    end if;

    if not exists (
      select 1 from public.research_lead_assignments r
       join public.profiles p on p.id = r.user_id
       where r.user_id = v_lead
         and p.role in ('reviewer'::public.ahplax_role,'admin'::public.ahplax_role)
    ) then
      raise exception 'The Research Lead approval is no longer valid because the assignment or staff role is inactive.';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.ahplax_require_draft_assessment_insert() from public, anon, authenticated;
revoke all on function public.ahplax_guard_assessment_updates() from public, anon, authenticated;
revoke all on function public.ahplax_recheck_approval_roles() from public, anon, authenticated;
