alter table public.token_unlock_review_decisions
  drop constraint if exists token_unlock_review_due_check;
alter table public.token_unlock_review_decisions
  add constraint token_unlock_review_decision_integrity check (
    (decision='approved'
      and project_match_confirmed is true
      and event_details_confirmed is true
      and source_evidence_confirmed is true
      and evidence_source_id is not null
      and review_due_at is not null
      and review_due_at>created_at)
    or
    (decision='rejected'
      and evidence_source_id is null
      and review_due_at is null)
  );
create unique index if not exists token_unlock_review_decisions_one_final_decision
  on public.token_unlock_review_decisions(candidate_id);