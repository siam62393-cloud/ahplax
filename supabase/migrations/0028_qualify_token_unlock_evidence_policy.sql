-- Strengthen review decision insertion so approvals always include all confirmations and current same-project Tokenomist evidence.
drop policy if exists "staff can append token unlock review decisions" on public.token_unlock_review_decisions;
create policy "staff can append token unlock review decisions"
 on public.token_unlock_review_decisions for insert to authenticated
 with check (
  private.ahplax_is_staff()
  and reviewer_id=(select auth.uid())
  and exists (
   select 1 from public.token_unlock_candidates c
   where c.id=token_unlock_review_decisions.candidate_id
     and c.imported_by<>(select auth.uid()) and c.status='pending_review'
  )
  and (
   decision='rejected'
   or (
    decision='approved' and project_match_confirmed is true
    and event_details_confirmed is true and source_evidence_confirmed is true
    and evidence_source_id is not null and review_due_at>now()
    and exists (
     select 1 from public.token_unlock_candidates c
     join public.evidence_sources e on e.id=token_unlock_review_decisions.evidence_source_id and e.project_id=c.project_id
     where c.id=token_unlock_review_decisions.candidate_id
       and e.status='verified' and e.checked_at is not null and e.review_due_at>now()
       and (lower(coalesce(e.publisher,'')) like '%tokenomist%'
         or lower(e.source_url) ~ '^https://([a-z0-9-]+\.)?tokenomist\.ai/')
    )
   )
  )
 );