-- Independent review controls for security audit and vulnerability evidence.
-- Security evidence remains pending until a different staff member reviews it.

alter table public.evidence_sources
  add column if not exists requires_independent_review boolean not null default false,
  add column if not exists review_scope text,
  add column if not exists report_date date,
  add column if not exists code_version text,
  add column if not exists findings_summary text,
  add column if not exists remediation_status text;

update public.evidence_sources e
set requires_independent_review = true
from public.projects p
where p.id = e.project_id
  and p.ticker in ('ARB','AVAX','ADA','LINK','ATOM','LTC','OP','DOT','POL','UNI')
  and (
    e.title ilike '%audit%' or e.title ilike '%security%' or
    e.title ilike '%vulnerability%' or e.title ilike '%advisory%' or
    e.title ilike '%incident%' or e.title ilike '%release security%'
  );

create table if not exists public.evidence_review_decisions (
  id uuid primary key default gen_random_uuid(),
  evidence_source_id uuid not null references public.evidence_sources(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id) on delete restrict,
  submitter_id uuid references auth.users(id) on delete set null,
  decision text not null check (decision in ('approved','rejected','reverified')),
  review_scope text not null,
  report_date date,
  code_version text,
  findings_summary text not null,
  remediation_status text not null,
  review_due_at timestamptz,
  reviewer_note text not null,
  created_at timestamptz not null default now(),
  constraint evidence_review_distinct_people check (submitter_id is null or submitter_id <> reviewer_id)
);
create index if not exists evidence_review_decisions_source_created_idx
  on public.evidence_review_decisions(evidence_source_id, created_at desc);
create index if not exists evidence_review_decisions_project_created_idx
  on public.evidence_review_decisions(project_id, created_at desc);

alter table public.evidence_review_decisions enable row level security;
revoke all on public.evidence_review_decisions from anon, authenticated;
grant select on public.evidence_review_decisions to authenticated;
drop policy if exists "Staff read evidence review decisions" on public.evidence_review_decisions;
create policy "Staff read evidence review decisions"
  on public.evidence_review_decisions for select to authenticated
  using (public.ahplax_is_staff());

create or replace function public.ahplax_guard_independent_evidence_review()
returns trigger language plpgsql set search_path = ''
as $$
declare v_role public.ahplax_role; v_review_changed boolean;
begin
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
  if v_role not in ('reviewer'::public.ahplax_role,'admin'::public.ahplax_role) then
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

drop trigger if exists guard_independent_evidence_review on public.evidence_sources;
create trigger guard_independent_evidence_review
before insert or update on public.evidence_sources
for each row execute function public.ahplax_guard_independent_evidence_review();

create or replace function private.ahplax_log_evidence_review_decision()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_decision text;
begin
  if not new.requires_independent_review then return new; end if;
  if row(new.status,new.checked_at,new.reviewed_by,new.review_due_at,new.reviewer_note,
         new.review_scope,new.report_date,new.code_version,new.findings_summary,new.remediation_status)
     is not distinct from
     row(old.status,old.checked_at,old.reviewed_by,old.review_due_at,old.reviewer_note,
         old.review_scope,old.report_date,old.code_version,old.findings_summary,old.remediation_status) then
    return new;
  end if;
  if new.status = 'rejected'::public.evidence_status then v_decision := 'rejected';
  elsif old.status = 'verified'::public.evidence_status then v_decision := 'reverified';
  else v_decision := 'approved'; end if;
  insert into public.evidence_review_decisions(
    evidence_source_id,project_id,reviewer_id,submitter_id,decision,
    review_scope,report_date,code_version,findings_summary,remediation_status,review_due_at,reviewer_note
  ) values (
    new.id,new.project_id,new.reviewed_by,new.submitted_by,v_decision,
    new.review_scope,new.report_date,new.code_version,new.findings_summary,new.remediation_status,
    new.review_due_at,new.reviewer_note
  );
  return new;
end;
$$;
revoke all on function private.ahplax_log_evidence_review_decision() from public, anon, authenticated;
drop trigger if exists log_evidence_review_decision on public.evidence_sources;
create trigger log_evidence_review_decision
after update on public.evidence_sources
for each row execute function private.ahplax_log_evidence_review_decision();

comment on table public.evidence_review_decisions is
  'Append-only reviewer decisions for evidence requiring independent review. Authenticated clients have SELECT only; a private trigger inserts decisions.';
