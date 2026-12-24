-- Permit authenticated staff to perform only the trigger-guarded final candidate review update.
create policy "staff can review token unlock candidates"
 on public.token_unlock_candidates for update to authenticated
 using(private.ahplax_is_staff())
 with check(private.ahplax_is_staff());