-- Claim-level evidence ledger for AhplaX research profiles.
create unique index if not exists evidence_sources_id_project_id_uidx on public.evidence_sources(id,project_id);
create table public.research_claims (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete restrict,
 claim_key text not null check (claim_key ~ '^[a-z0-9][a-z0-9._-]{1,99}$'),
 claim_text text not null check (char_length(btrim(claim_text)) between 20 and 2000),
 claim_category text not null check (claim_category in ('overview','architecture','consensus','token_utility','tokenomics','governance','security','adoption','risk','other')),
 status text not null default 'draft' check (status in ('draft','needs_review','verified','rejected')),
 limitation_note text,
 created_by uuid not null references public.profiles(id) on delete restrict,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 reviewed_by uuid references public.profiles(id) on delete restrict,
 reviewed_at timestamptz,
 review_due_at timestamptz,
 reviewer_decision_note text,
 unique(project_id,claim_key), unique(id,project_id),
 check ((status in ('draft','needs_review') and reviewed_by is null and reviewed_at is null and review_due_at is null)
 or (status='verified' and reviewed_by is not null and reviewed_at is not null and review_due_at is not null and review_due_at>reviewed_at)
 or (status='rejected' and reviewed_by is not null and reviewed_at is not null and review_due_at is null))
);
create table public.claim_evidence_passages (
 id uuid primary key default gen_random_uuid(),
 claim_id uuid not null, project_id uuid not null, evidence_source_id uuid not null,
 relation text not null check (relation in ('supports','contradicts','context')),
 locator text not null check (char_length(btrim(locator)) between 3 and 500),
 supporting_passage text not null check (char_length(btrim(supporting_passage)) between 20 and 2000),
 interpretation_note text not null check (char_length(btrim(interpretation_note)) between 10 and 1500),
 source_url_snapshot text not null check (source_url_snapshot ~ '^https://'),
 source_date date, accessed_at timestamptz not null default now(),
 added_by uuid not null references public.profiles(id) on delete restrict,
 created_at timestamptz not null default now(),
 foreign key (claim_id,project_id) references public.research_claims(id,project_id) on delete restrict,
 foreign key (evidence_source_id,project_id) references public.evidence_sources(id,project_id) on delete restrict,
 unique(claim_id,evidence_source_id,locator,relation)
);
create index research_claims_project_status_idx on public.research_claims(project_id,status);
create index claim_evidence_passages_claim_idx on public.claim_evidence_passages(claim_id);
create index claim_evidence_passages_source_idx on public.claim_evidence_passages(evidence_source_id);
create table public.claim_review_decisions (
 id uuid primary key default gen_random_uuid(),
 claim_id uuid not null references public.research_claims(id) on delete restrict,
 project_id uuid not null references public.projects(id) on delete restrict,
 reviewer_id uuid not null references public.profiles(id) on delete restrict,
 decision text not null check (decision in ('verified','rejected')),
 rationale text not null check (char_length(btrim(rationale)) between 20 and 2000),
 decided_at timestamptz not null default now(),
 foreign key (claim_id,project_id) references public.research_claims(id,project_id) on delete restrict
);
create index claim_review_decisions_claim_idx on public.claim_review_decisions(claim_id,decided_at desc);
alter table public.research_claims enable row level security;
alter table public.claim_evidence_passages enable row level security;
alter table public.claim_review_decisions enable row level security;
revoke all on table public.research_claims,public.claim_evidence_passages,public.claim_review_decisions from anon,authenticated;
grant select,insert,update on table public.research_claims to authenticated;
grant select,insert,update on table public.claim_evidence_passages to authenticated;
grant select,insert on table public.claim_review_decisions to authenticated;
create policy "staff can read research claims" on public.research_claims for select to authenticated using(public.ahplax_is_staff());
create policy "staff can create research claims" on public.research_claims for insert to authenticated with check(public.ahplax_is_staff() and created_by=(select auth.uid()) and status='draft');
create policy "staff can update research claims" on public.research_claims for update to authenticated using(public.ahplax_is_staff()) with check(public.ahplax_is_staff());
create policy "staff can read claim passages" on public.claim_evidence_passages for select to authenticated using(public.ahplax_is_staff());
create policy "staff can add claim passages" on public.claim_evidence_passages for insert to authenticated with check(public.ahplax_is_staff() and added_by=(select auth.uid()) and exists(select 1 from public.research_claims c where c.id=claim_id and c.project_id=project_id and c.status in ('draft','needs_review')));
create policy "staff can update claim passages before claim review" on public.claim_evidence_passages for update to authenticated using(public.ahplax_is_staff() and exists(select 1 from public.research_claims c where c.id=claim_id and c.status in ('draft','needs_review'))) with check(public.ahplax_is_staff() and exists(select 1 from public.research_claims c where c.id=claim_id and c.status in ('draft','needs_review')));
create policy "staff can read claim review decisions" on public.claim_review_decisions for select to authenticated using(public.ahplax_is_staff());
create policy "reviewers can append claim decisions" on public.claim_review_decisions for insert to authenticated with check(public.ahplax_is_staff() and reviewer_id=(select auth.uid()) and exists(select 1 from public.research_claims c where c.id=claim_id and c.project_id=project_id and c.created_by<>(select auth.uid()) and c.status in ('needs_review','verified','rejected')));
create or replace function public.ahplax_guard_research_claim() returns trigger language plpgsql set search_path='' as $$
declare v_uid uuid := (select auth.uid()); v_support_count integer; v_all_sources_verified boolean;
begin
 if tg_op='INSERT' then
  if new.status<>'draft' or new.created_by is distinct from v_uid then raise exception 'Claims must be created as drafts by the signed-in staff member.'; end if;
  return new;
 end if;
 if row(new.project_id,new.claim_key,new.claim_text,new.claim_category,new.limitation_note,new.created_by) is distinct from row(old.project_id,old.claim_key,old.claim_text,old.claim_category,old.limitation_note,old.created_by) and old.status in ('verified','rejected') then raise exception 'Reviewed claims are immutable; create a new claim version.'; end if;
 if old.status in ('verified','rejected') and new.status<>old.status then raise exception 'A reviewed claim cannot be reopened or changed in place.'; end if;
 if new.status='needs_review' and old.status='draft' and not exists(select 1 from public.claim_evidence_passages p where p.claim_id=new.id and p.project_id=new.project_id and p.relation='supports') then raise exception 'At least one supporting passage is required before submission.'; end if;
 if new.status in ('verified','rejected') and new.status is distinct from old.status then
  if v_uid is null or new.reviewed_by is distinct from v_uid then raise exception 'The signed-in reviewer must be recorded on the claim decision.'; end if;
  if new.created_by=v_uid then raise exception 'Claim authors cannot independently review their own claims.'; end if;
  if not public.ahplax_is_staff() then raise exception 'Only a reviewer or administrator can decide a claim.'; end if;
  if nullif(btrim(new.reviewer_decision_note),'') is null then raise exception 'A reviewer decision rationale is required.'; end if;
  select count(*) filter(where p.relation='supports'),bool_and(e.status='verified' and e.checked_at is not null and e.review_due_at>now())
   into v_support_count,v_all_sources_verified from public.claim_evidence_passages p join public.evidence_sources e on e.id=p.evidence_source_id and e.project_id=p.project_id where p.claim_id=new.id and p.project_id=new.project_id;
  if new.status='verified' and (coalesce(v_support_count,0)=0 or v_all_sources_verified is not true) then raise exception 'Claim verification requires supporting passages backed by current, verified source records.'; end if;
  new.reviewed_at:=now();
  if new.status='verified' then if new.review_due_at is null or new.review_due_at<=now() then raise exception 'Verified claims require a future review deadline.'; end if; else new.review_due_at:=null; end if;
 end if;
 new.updated_at:=now(); return new;
end; $$;
create trigger research_claims_guard before insert or update on public.research_claims for each row execute function public.ahplax_guard_research_claim();
create or replace function public.ahplax_append_claim_review_decision() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status in ('verified','rejected') and new.status is distinct from old.status then
  insert into public.claim_review_decisions(claim_id,project_id,reviewer_id,decision,rationale) values(new.id,new.project_id,new.reviewed_by,new.status,new.reviewer_decision_note);
 end if; return new;
end; $$;
create trigger research_claims_append_decision after update on public.research_claims for each row execute function public.ahplax_append_claim_review_decision();
create or replace function public.ahplax_prevent_claim_decision_mutation() returns trigger language plpgsql set search_path='' as $$ begin raise exception 'Claim review decisions are append-only.'; end; $$;
create trigger claim_review_decisions_no_update before update or delete on public.claim_review_decisions for each row execute function public.ahplax_prevent_claim_decision_mutation();
create or replace view public.published_research_claims with(security_invoker=true) as
select c.id as claim_id,c.project_id,p.name as project_name,p.ticker,c.claim_key,c.claim_text,c.claim_category,c.limitation_note,c.reviewed_at,c.review_due_at as claim_review_due_at,ep.id as passage_id,ep.evidence_source_id,e.title as evidence_title,ep.source_url_snapshot as source_url,ep.locator,ep.supporting_passage,ep.interpretation_note,ep.relation,ep.source_date,e.review_due_at as evidence_review_due_at
from public.research_claims c join public.projects p on p.id=c.project_id join public.claim_evidence_passages ep on ep.claim_id=c.id and ep.project_id=c.project_id join public.evidence_sources e on e.id=ep.evidence_source_id and e.project_id=ep.project_id
where p.status='published' and c.status='verified' and c.review_due_at>now() and e.status='verified' and e.review_due_at>now() and ep.relation in ('supports','context');
revoke all on public.published_research_claims from anon,authenticated;
grant select on public.published_research_claims to anon,authenticated;
