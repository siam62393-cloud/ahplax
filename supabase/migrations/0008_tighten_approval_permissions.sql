-- Tighten client grants and revalidate approval eligibility at publication time.
revoke all on public.assessment_approvals from public, anon, authenticated;
grant select, insert on public.assessment_approvals to authenticated;

revoke all on public.research_lead_assignments from public, anon, authenticated;
grant select, insert, delete on public.research_lead_assignments to authenticated;

revoke update on public.profiles from public, anon, authenticated;
grant update (role) on public.profiles to authenticated;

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
       where r.user_id = v_lead
    ) then
      raise exception 'The Research Lead approval is no longer valid because the assignment is inactive.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists a_recheck_approval_roles on public.assessments;
create trigger a_recheck_approval_roles
before update of status on public.assessments
for each row execute procedure public.ahplax_recheck_approval_roles();

revoke all on function public.ahplax_recheck_approval_roles() from public, anon, authenticated;
