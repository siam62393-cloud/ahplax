alter table public.claim_evidence_passages drop constraint if exists claim_evidence_passages_supporting_passage_check;
alter table public.claim_evidence_passages add constraint claim_evidence_passages_supporting_passage_check check(char_length(btrim(supporting_passage)) between 20 and 500);
create or replace function public.ahplax_guard_claim_passage() returns trigger language plpgsql set search_path='' as $$
declare v_source_url text;
begin
 select e.source_url into v_source_url from public.evidence_sources e where e.id=new.evidence_source_id and e.project_id=new.project_id;
 if v_source_url is null or v_source_url is distinct from new.source_url_snapshot then raise exception 'Passage URL snapshot must exactly match the linked evidence source URL.'; end if;
 if new.accessed_at>now()+interval '5 minutes' then raise exception 'Passage access timestamp cannot be in the future.'; end if;
 return new;
end; $$;
create trigger claim_passages_guard before insert or update on public.claim_evidence_passages for each row execute function public.ahplax_guard_claim_passage();
grant select on public.research_claims,public.claim_evidence_passages to anon;
create policy "public can read only published verified claims" on public.research_claims for select to anon using(status='verified' and review_due_at>now() and exists(select 1 from public.projects p where p.id=research_claims.project_id and p.status='published'));
create policy "public can read only current supporting passages" on public.claim_evidence_passages for select to anon using(
 relation in ('supports','context') and exists(
  select 1 from public.research_claims c join public.projects p on p.id=c.project_id join public.evidence_sources e on e.id=claim_evidence_passages.evidence_source_id
  where c.id=claim_evidence_passages.claim_id and c.project_id=claim_evidence_passages.project_id and c.status='verified' and c.review_due_at>now() and p.status='published' and e.project_id=claim_evidence_passages.project_id and e.status='verified' and e.review_due_at>now()
 )
);
