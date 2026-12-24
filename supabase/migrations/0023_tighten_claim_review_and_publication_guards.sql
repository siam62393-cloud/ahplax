-- Tighten claim author immutability, review freeze, and public read gates.
drop policy if exists "public can read only published verified claims" on public.research_claims;
create policy "public can read only published verified claims" on public.research_claims for select to anon,authenticated
using(status='verified' and review_due_at>now() and exists(select 1 from public.projects p where p.id=research_claims.project_id and p.status='published'));
drop policy if exists "public can read only current supporting passages" on public.claim_evidence_passages;
create policy "public can read only current supporting passages" on public.claim_evidence_passages for select to anon,authenticated
using(relation in ('supports','context') and exists(
 select 1 from public.research_claims c join public.projects p on p.id=c.project_id
 join public.evidence_sources e on e.id=claim_evidence_passages.evidence_source_id
 where c.id=claim_evidence_passages.claim_id and c.project_id=claim_evidence_passages.project_id
 and c.status='verified' and c.review_due_at>now() and p.status='published'
 and e.project_id=claim_evidence_passages.project_id and e.status='verified'
 and e.review_due_at>now() and e.source_url=claim_evidence_passages.source_url_snapshot
));
drop policy if exists "staff can add claim passages" on public.claim_evidence_passages;
create policy "staff can add claim passages" on public.claim_evidence_passages for insert to authenticated
with check(public.ahplax_is_staff() and added_by=(select auth.uid()) and exists(
 select 1 from public.research_claims c where c.id=claim_evidence_passages.claim_id and c.project_id=claim_evidence_passages.project_id and c.status='draft'));
drop policy if exists "staff can update claim passages before claim review" on public.claim_evidence_passages;
create policy "staff can update claim passages before claim review" on public.claim_evidence_passages for update to authenticated
using(public.ahplax_is_staff() and exists(select 1 from public.research_claims c where c.id=claim_evidence_passages.claim_id and c.status='draft'))
with check(public.ahplax_is_staff() and exists(select 1 from public.research_claims c where c.id=claim_evidence_passages.claim_id and c.status='draft'));

create or replace function public.ahplax_guard_research_claim()
returns trigger language plpgsql set search_path=''
as $$
declare v_uid uuid := (select auth.uid()); v_support_count integer; v_all_sources_verified boolean;
begin
 if tg_op='INSERT' then
  if new.status<>'draft' or new.created_by is distinct from v_uid then raise exception 'Claims must be created as drafts by the signed-in staff member.'; end if;
  return new;
 end if;
 if new.created_by is distinct from old.created_by then raise exception 'Claim author cannot be changed.'; end if;
 if old.status='needs_review' and row(new.project_id,new.claim_key,new.claim_text,new.claim_category,new.limitation_note)
    is distinct from row(old.project_id,old.claim_key,old.claim_text,old.claim_category,old.limitation_note) then
  raise exception 'Submitted claims cannot be edited while under independent review.';
 end if;
 if row(new.project_id,new.claim_key,new.claim_text,new.claim_category,new.limitation_note,new.created_by)
    is distinct from row(old.project_id,old.claim_key,old.claim_text,old.claim_category,old.limitation_note,old.created_by)
    and old.status in ('verified','rejected') then raise exception 'Reviewed claims are immutable; create a new claim version.'; end if;
 if old.status in ('verified','rejected') and new.status<>old.status then raise exception 'A reviewed claim cannot be reopened or changed in place.'; end if;
 if old.status='needs_review' and new.status='draft' and v_uid is distinct from old.created_by then raise exception 'Only the claim author may withdraw a claim from review.'; end if;
 if new.status='needs_review' and old.status='draft' and not exists(select 1 from public.claim_evidence_passages p where p.claim_id=new.id and p.project_id=new.project_id and p.relation='supports') then raise exception 'At least one supporting passage is required before submission.'; end if;
 if new.status in ('verified','rejected') and new.status is distinct from old.status then
  if v_uid is null or new.reviewed_by is distinct from v_uid then raise exception 'The signed-in reviewer must be recorded on the claim decision.'; end if;
  if new.created_by=v_uid then raise exception 'Claim authors cannot independently review their own claims.'; end if;
  if not public.ahplax_is_staff() then raise exception 'Only a reviewer or administrator can decide a claim.'; end if;
  if nullif(btrim(new.reviewer_decision_note),'') is null then raise exception 'A reviewer decision rationale is required.'; end if;
  select count(*) filter(where p.relation='supports'),
         bool_and(e.status='verified' and e.checked_at is not null and e.review_due_at>now() and e.source_url=p.source_url_snapshot)
    into v_support_count,v_all_sources_verified
    from public.claim_evidence_passages p join public.evidence_sources e on e.id=p.evidence_source_id and e.project_id=p.project_id
   where p.claim_id=new.id and p.project_id=new.project_id;
  if new.status='verified' and (coalesce(v_support_count,0)=0 or v_all_sources_verified is not true) then raise exception 'Claim verification requires current verified sources and matching source URL snapshots.'; end if;
  new.reviewed_at:=now();
  if new.status='verified' then
   if new.review_due_at is null or new.review_due_at<=now() then raise exception 'Verified claims require a future review deadline.'; end if;
  else new.review_due_at:=null; end if;
 end if;
 new.updated_at:=now(); return new;
end;
$$;

create or replace function public.ahplax_guard_claim_passage()
returns trigger language plpgsql set search_path=''
as $$
declare v_source_url text;
begin
 if tg_op='UPDATE' and new.added_by is distinct from old.added_by then raise exception 'Passage author cannot be changed.'; end if;
 select e.source_url into v_source_url from public.evidence_sources e where e.id=new.evidence_source_id and e.project_id=new.project_id;
 if v_source_url is null or v_source_url is distinct from new.source_url_snapshot then raise exception 'Passage URL snapshot must exactly match the linked evidence source URL.'; end if;
 if new.accessed_at>now()+interval '5 minutes' then raise exception 'Passage access timestamp cannot be in the future.'; end if;
 return new;
end;
$$;

create or replace view public.published_research_claims with(security_invoker=true) as
select c.id as claim_id,c.project_id,p.name as project_name,p.ticker,c.claim_key,c.claim_text,c.claim_category,c.limitation_note,c.reviewed_at,c.review_due_at as claim_review_due_at,
 ep.id as passage_id,ep.evidence_source_id,e.title as evidence_title,ep.source_url_snapshot as source_url,ep.locator,ep.supporting_passage,ep.interpretation_note,ep.relation,ep.source_date,e.review_due_at as evidence_review_due_at
from public.research_claims c join public.projects p on p.id=c.project_id
join public.claim_evidence_passages ep on ep.claim_id=c.id and ep.project_id=c.project_id
join public.evidence_sources e on e.id=ep.evidence_source_id and e.project_id=ep.project_id
where p.status='published' and c.status='verified' and c.review_due_at>now() and e.status='verified' and e.review_due_at>now()
and e.source_url=ep.source_url_snapshot and ep.relation in ('supports','context');
