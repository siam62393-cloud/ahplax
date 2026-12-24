-- Retain the independent-review ledger and automatically flag new security evidence.
alter table public.evidence_review_decisions
  drop constraint if exists evidence_review_decisions_evidence_source_id_fkey,
  drop constraint if exists evidence_review_decisions_project_id_fkey;
alter table public.evidence_review_decisions
  add constraint evidence_review_decisions_evidence_source_id_fkey
    foreign key (evidence_source_id) references public.evidence_sources(id) on delete restrict,
  add constraint evidence_review_decisions_project_id_fkey
    foreign key (project_id) references public.projects(id) on delete restrict;

create or replace function public.ahplax_guard_independent_evidence_review()
returns trigger language plpgsql set search_path = ''
as $$
declare v_role public.ahplax_role; v_review_changed boolean;
begin
  if tg_op = 'INSERT'
     and exists (select 1 from public.projects p where p.id=new.project_id
                 and p.ticker in ('ARB','AVAX','ADA','LINK','ATOM','LTC','OP','DOT','POL','UNI'))
     and (new.kind='audit_report'::public.evidence_kind
          or new.title ilike '%security%' or new.title ilike '%vulnerability%'
          or new.title ilike '%advisory%' or new.title ilike '%incident%'
          or new.title ilike '%release security%') then
    new.requires_independent_review := true;
  end if;
  if tg_op = 'UPDATE' and old.requires_independent_review and not new.requires_independent_review then
    raise exception 'Independent review requirement cannot be removed from this evidence record.';
  end if;
  if not new.requires_independent_review then return new; end if;
  if tg_op = 'INSERT' then
    if new.status <> 'pending'::public.evidence_status then
      raise exception 'Security evidence must be submitted as pending.';
    end if;
    return new;
  end if;
  v_review_changed :=
    row(new.status,new.checked_at,new.reviewed_by,new.review_due_at,new.reviewer_note,
        new.review_scope,new.report_date,new.code_version,new.findings_summary,new.remediation_status)
    is distinct from
    row(old.status,old.checked_at,old.reviewed_by,old.review_due_at,old.reviewer_note,
        old.review_scope,old.report_date,old.code_version,old.findings_summary,old.remediation_status);
  if not v_review_changed then return new; end if;
  if new.status not in ('verified'::public.evidence_status,'rejected'::public.evidence_status) then
    raise exception 'Security evidence review updates must end in verified or rejected status.';
  end if;
  if (select auth.uid()) is null or new.reviewed_by is distinct from (select auth.uid()) then
    raise exception 'The authenticated reviewer must be recorded as the evidence reviewer.';
  end if;
  select p.role into v_role from public.profiles p where p.id = (select auth.uid());
  if v_role is null or v_role not in ('reviewer'::public.ahplax_role,'admin'::public.ahplax_role) then
    raise exception 'Only an authorized reviewer or administrator may decide security evidence.';
  end if;
  if new.submitted_by is null or new.submitted_by = (select auth.uid()) then
    raise exception 'Independent review required: the submitter cannot approve or reject their own evidence.';
  end if;
  if nullif(trim(new.reviewer_note),'') is null
     or nullif(trim(new.review_scope),'') is null
     or nullif(trim(new.findings_summary),'') is null
     or nullif(trim(new.remediation_status),'') is null then
    raise exception 'Reviewer note, source scope, findings summary, and remediation status are required.';
  end if;
  if new.status = 'verified'::public.evidence_status then
    if new.checked_at is null or new.review_due_at is null or new.review_due_at <= now() then
      raise exception 'Approval requires a verification timestamp and future review deadline.';
    end if;
  else
    new.review_due_at := null;
  end if;
  return new;
end;
$$;
