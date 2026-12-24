-- Tighten table-level grants; RLS remains the row-level authorization layer.
revoke all privileges on table public.token_unlock_candidates from anon, authenticated;
grant select, insert, update on table public.token_unlock_candidates to authenticated;
revoke all privileges on table public.token_unlock_review_decisions from anon, authenticated;
grant select, insert on table public.token_unlock_review_decisions to authenticated;
-- The public API must not expose candidate/reviewer tables to anonymous callers.
revoke all privileges on table public.token_unlock_candidates from anon;
revoke all privileges on table public.token_unlock_review_decisions from anon;