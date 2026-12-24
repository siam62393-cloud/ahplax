-- Allow authenticated sessions to resolve only explicitly granted private helper functions
-- used by RLS policies. This does not expose private tables or grant table access.
grant usage on schema private to authenticated;
grant execute on function private.ahplax_is_admin() to authenticated;
grant execute on function private.ahplax_is_staff() to authenticated;
