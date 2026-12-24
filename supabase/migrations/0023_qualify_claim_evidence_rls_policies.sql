drop policy if exists "staff can add claim passages" on public.claim_evidence_passages;
create policy "staff can add claim passages" on public.claim_evidence_passages for insert to authenticated
with check(public.ahplax_is_staff() and added_by=(select auth.uid()) and exists(
 select 1 from public.research_claims c where c.id=claim_evidence_passages.claim_id
 and c.project_id=claim_evidence_passages.project_id and c.status in ('draft','needs_review')
));
drop policy if exists "reviewers can append claim decisions" on public.claim_review_decisions;
create policy "reviewers can append claim decisions" on public.claim_review_decisions for insert to authenticated
with check(public.ahplax_is_staff() and reviewer_id=(select auth.uid()) and exists(
 select 1 from public.research_claims c where c.id=claim_review_decisions.claim_id
 and c.project_id=claim_review_decisions.project_id and c.created_by<>(select auth.uid())
 and c.status in ('needs_review','verified','rejected')
));
