-- Private staging and independent review workflow for Tokenomist unlock candidates.
create table if not exists public.token_unlock_candidates (
 id uuid primary key default gen_random_uuid(),
 candidate_key text not null unique,
 project_id uuid not null references public.projects(id) on delete restrict,
 ticker text not null,
 provider_project_name text,
 provider_symbol text not null,
 tokenomist_token_id text not null,
 unlock_date timestamptz not null,
 token_amount numeric(38,12) not null check(token_amount>0),
 allocation_breakdown jsonb not null default '[]'::jsonb check(jsonb_typeof(allocation_breakdown)='array'),
 precision text, source_type text, provider_updated_at timestamptz,
 provider text not null default 'Tokenomist',
 source_url_snapshot text not null,
 retrieved_at timestamptz not null,
 imported_by uuid not null references public.profiles(id) on delete restrict,
 status text not null default 'pending_review' check(status in ('pending_review','approved','rejected')),
 evidence_source_id uuid references public.evidence_sources(id) on delete restrict,
 reviewed_by uuid references public.profiles(id) on delete restrict,
 reviewed_at timestamptz, review_due_at timestamptz,
 public_eligible boolean not null default false check(public_eligible=false),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint token_unlock_candidate_provider check(provider='Tokenomist'),
 constraint token_unlock_candidate_source_url check(source_url_snapshot ~ '^https://api\.tokenomist\.ai/v4/unlock/events\?tokenId=')
);
create index if not exists token_unlock_candidates_queue_idx on public.token_unlock_candidates(status,unlock_date);
create index if not exists token_unlock_candidates_project_idx on public.token_unlock_candidates(project_id,unlock_date);

create table if not exists public.token_unlock_review_decisions (
 id uuid primary key default gen_random_uuid(),
 candidate_id uuid not null references public.token_unlock_candidates(id) on delete restrict,
 reviewer_id uuid not null references public.profiles(id) on delete restrict,
 decision text not null check(decision in ('approved','rejected')),
 project_match_confirmed boolean not null,
 event_details_confirmed boolean not null,
 source_evidence_confirmed boolean not null,
 evidence_source_id uuid references public.evidence_sources(id) on delete restrict,
 rationale text not null check(char_length(trim(rationale))>=30),
 review_due_at timestamptz,
 created_at timestamptz not null default now(),
 constraint token_unlock_review_due_check check(
  (decision='approved' and review_due_at is not null and review_due_at>created_at)
  or (decision='rejected' and review_due_at is null)
 )
);
create index if not exists token_unlock_review_decisions_candidate_idx on public.token_unlock_review_decisions(candidate_id,created_at desc);

alter table public.token_unlock_candidates enable row level security;
alter table public.token_unlock_review_decisions enable row level security;
create policy "staff can read token unlock candidates" on public.token_unlock_candidates for select to authenticated using(private.ahplax_is_staff());
create policy "admins can import token unlock candidates" on public.token_unlock_candidates for insert to authenticated with check(
 private.ahplax_is_admin() and imported_by=(select auth.uid()) and status='pending_review'
 and reviewed_by is null and evidence_source_id is null and public_eligible=false
);
create policy "staff can read token unlock review decisions" on public.token_unlock_review_decisions for select to authenticated using(private.ahplax_is_staff());
create policy "staff can append token unlock review decisions" on public.token_unlock_review_decisions for insert to authenticated with check(
 private.ahplax_is_staff() and reviewer_id=(select auth.uid()) and exists(
  select 1 from public.token_unlock_candidates c where c.id=candidate_id and c.imported_by<>(select auth.uid())
 )
);

create or replace function public.ahplax_guard_token_unlock_candidate()
returns trigger language plpgsql set search_path=''
as $$
declare v_project_ticker text; v_role public.ahplax_role; v_source public.evidence_sources%rowtype;
begin
 if tg_op='INSERT' then
  select p.ticker into v_project_ticker from public.projects p where p.id=new.project_id;
  if v_project_ticker is null or upper(v_project_ticker)<>upper(new.ticker) then raise exception 'Candidate ticker does not exactly match the selected AhplaX project.'; end if;
  if new.imported_by is distinct from (select auth.uid()) or new.status<>'pending_review' or new.public_eligible is distinct from false or new.reviewed_by is not null then
   raise exception 'Candidates must be imported by the signed-in administrator as pending and non-public.';
  end if;
  return new;
 end if;
 if row(new.candidate_key,new.project_id,new.ticker,new.provider_project_name,new.provider_symbol,new.tokenomist_token_id,new.unlock_date,new.token_amount,new.allocation_breakdown,new.precision,new.source_type,new.provider_updated_at,new.provider,new.source_url_snapshot,new.retrieved_at,new.imported_by,new.public_eligible)
  is distinct from row(old.candidate_key,old.project_id,old.ticker,old.provider_project_name,old.provider_symbol,old.tokenomist_token_id,old.unlock_date,old.token_amount,old.allocation_breakdown,old.precision,old.source_type,old.provider_updated_at,old.provider,old.source_url_snapshot,old.retrieved_at,old.imported_by,old.public_eligible) then
  raise exception 'Imported Tokenomist candidate facts are immutable; import a new provider snapshot instead.';
 end if;
 if old.status<>'pending_review' or new.status not in ('approved','rejected') then raise exception 'Only pending candidates can receive one final review decision.'; end if;
 if new.reviewed_by is distinct from (select auth.uid()) or new.reviewed_by=old.imported_by then raise exception 'A different authenticated reviewer must decide this candidate.'; end if;
 select p.role into v_role from public.profiles p where p.id=(select auth.uid());
 if v_role is null or v_role not in ('admin'::public.ahplax_role,'reviewer'::public.ahplax_role) then raise exception 'Only an authorized reviewer or administrator may decide candidates.'; end if;
 if new.reviewed_at is null then raise exception 'Review timestamp is required.'; end if;
 if new.status='approved' then
  if new.evidence_source_id is null or new.review_due_at is null or new.review_due_at<=now() then raise exception 'Approval requires same-project current Tokenomist source evidence and a future review deadline.'; end if;
  select * into v_source from public.evidence_sources e where e.id=new.evidence_source_id and e.project_id=new.project_id;
  if not found or v_source.status<>'verified' or v_source.checked_at is null or v_source.review_due_at is null or v_source.review_due_at<=now()
   or not (lower(coalesce(v_source.publisher,'')) like '%tokenomist%' or lower(v_source.source_url) ~ '^https://([a-z0-9-]+\.)?tokenomist\.ai/') then
   raise exception 'Approval requires current verified Tokenomist source evidence linked to the same project.';
  end if;
 else
  if new.evidence_source_id is not null or new.review_due_at is not null then raise exception 'Rejected candidates cannot carry an approval evidence link or review deadline.'; end if;
 end if;
 new.updated_at:=now(); return new;
end;
$$;

create or replace function public.ahplax_review_token_unlock_candidate(
 p_candidate_id uuid,p_decision text,p_evidence_source_id uuid,
 p_project_match_confirmed boolean,p_event_details_confirmed boolean,p_source_evidence_confirmed boolean,
 p_rationale text,p_review_due_at timestamptz default null
) returns uuid language plpgsql security invoker set search_path=''
as $$
declare v_candidate public.token_unlock_candidates%rowtype; v_review_id uuid;
begin
 if (select auth.uid()) is null or not private.ahplax_is_staff() then raise exception 'Reviewer or administrator access required.'; end if;
 select * into v_candidate from public.token_unlock_candidates where id=p_candidate_id for update;
 if not found then raise exception 'Candidate not found.'; end if;
 if v_candidate.status<>'pending_review' then raise exception 'Candidate has already been reviewed.'; end if;
 if v_candidate.imported_by=(select auth.uid()) then raise exception 'Independent review required: importer cannot review their own candidate.'; end if;
 if p_decision not in ('approved','rejected') then raise exception 'Invalid review decision.'; end if;
 if char_length(trim(coalesce(p_rationale,'')))<30 then raise exception 'Reviewer rationale must contain at least 30 characters.'; end if;
 if p_decision='approved' then
  if p_project_match_confirmed is not true or p_event_details_confirmed is not true or p_source_evidence_confirmed is not true or p_evidence_source_id is null or p_review_due_at is null or p_review_due_at<=now() then
   raise exception 'Approval requires confirmation of project match, event details, source evidence, and a future review deadline.';
  end if;
 else p_evidence_source_id:=null; p_review_due_at:=null; end if;
 insert into public.token_unlock_review_decisions(candidate_id,reviewer_id,decision,project_match_confirmed,event_details_confirmed,source_evidence_confirmed,evidence_source_id,rationale,review_due_at)
 values(p_candidate_id,(select auth.uid()),p_decision,coalesce(p_project_match_confirmed,false),coalesce(p_event_details_confirmed,false),coalesce(p_source_evidence_confirmed,false),p_evidence_source_id,trim(p_rationale),p_review_due_at)
 returning id into v_review_id;
 update public.token_unlock_candidates set status=p_decision,evidence_source_id=p_evidence_source_id,reviewed_by=(select auth.uid()),reviewed_at=now(),review_due_at=p_review_due_at
 where id=p_candidate_id and status='pending_review';
 return v_review_id;
end;
$$;

create or replace function public.ahplax_block_token_unlock_review_mutation()
returns trigger language plpgsql set search_path=''
as $$ begin raise exception 'Token unlock review decisions are append-only and cannot be changed or deleted.'; end; $$;
create trigger token_unlock_review_immutable before update or delete on public.token_unlock_review_decisions for each row execute function public.ahplax_block_token_unlock_review_mutation();

revoke all on public.token_unlock_candidates from anon;
revoke all on public.token_unlock_review_decisions from anon;
grant select,insert,update on public.token_unlock_candidates to authenticated;
grant select,insert on public.token_unlock_review_decisions to authenticated;
revoke all on function public.ahplax_review_token_unlock_candidate(uuid,text,uuid,boolean,boolean,boolean,text,timestamptz) from public,anon;
grant execute on function public.ahplax_review_token_unlock_candidate(uuid,text,uuid,boolean,boolean,boolean,text,timestamptz) to authenticated;
comment on table public.token_unlock_candidates is 'Private Tokenomist unlock candidate staging records; provider facts immutable and public_eligible permanently false.';
comment on table public.token_unlock_review_decisions is 'Append-only independent reviewer decisions; internal approval does not publish calendar events.';
