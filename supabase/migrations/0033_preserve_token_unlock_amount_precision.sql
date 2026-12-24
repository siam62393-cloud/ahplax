alter table public.token_unlock_candidates
 alter column token_amount type numeric(60,30)
 using token_amount::numeric(60,30);