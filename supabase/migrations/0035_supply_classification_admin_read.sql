-- Allow authenticated AhplaX research staff to read provisional supply classifications.
-- Writes remain unavailable through the browser; changes require controlled backend/admin SQL.
grant select on table public.project_supply_classifications to authenticated;
create policy "research staff can read project supply classifications"
on public.project_supply_classifications
for select
to authenticated
using (
 exists (
  select 1 from public.profiles profile
  where profile.id = (select auth.uid())
    and profile.role in ('admin','reviewer')
 )
);
