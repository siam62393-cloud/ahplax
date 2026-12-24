-- Append-only evidence change history for reviewer accountability.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.ahplax_log_evidence_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_action text;
  v_id text;
begin
  if tg_op = 'INSERT' then
    v_action := 'evidence_submitted';
    v_id := new.id::text;
    v_new := jsonb_build_object('title',new.title,'kind',new.kind,'source_url',new.source_url,'publisher',new.publisher,'status',new.status,'checked_at',new.checked_at,'reviewed_by',new.reviewed_by,'review_due_at',new.review_due_at,'reviewer_note',new.reviewer_note);
  elsif tg_op = 'UPDATE' then
    if row(old.title,old.kind,old.source_url,old.publisher,old.status,old.checked_at,old.reviewed_by,old.review_due_at,old.reviewer_note)
       is not distinct from
       row(new.title,new.kind,new.source_url,new.publisher,new.status,new.checked_at,new.reviewed_by,new.review_due_at,new.reviewer_note) then return new; end if;
    v_action := 'evidence_updated'; v_id := new.id::text;
    v_old := jsonb_build_object('title',old.title,'kind',old.kind,'source_url',old.source_url,'publisher',old.publisher,'status',old.status,'checked_at',old.checked_at,'reviewed_by',old.reviewed_by,'review_due_at',old.review_due_at,'reviewer_note',old.reviewer_note);
    v_new := jsonb_build_object('title',new.title,'kind',new.kind,'source_url',new.source_url,'publisher',new.publisher,'status',new.status,'checked_at',new.checked_at,'reviewed_by',new.reviewed_by,'review_due_at',new.review_due_at,'reviewer_note',new.reviewer_note);
  else
    v_action := 'evidence_deleted'; v_id := old.id::text;
    v_old := jsonb_build_object('title',old.title,'kind',old.kind,'source_url',old.source_url,'publisher',old.publisher,'status',old.status,'checked_at',old.checked_at,'reviewed_by',old.reviewed_by,'review_due_at',old.review_due_at,'reviewer_note',old.reviewer_note);
  end if;
  insert into public.audit_logs(actor_id,action,table_name,record_id,details)
  values ((select auth.uid()),v_action,'evidence_sources',v_id,
    jsonb_strip_nulls(jsonb_build_object('project_id',case when tg_op='DELETE' then old.project_id else new.project_id end,'old',v_old,'new',v_new)));
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function private.ahplax_log_evidence_change() from public, anon, authenticated;
drop trigger if exists audit_evidence_source_changes on public.evidence_sources;
create trigger audit_evidence_source_changes after insert or update or delete on public.evidence_sources
for each row execute function private.ahplax_log_evidence_change();

revoke all on public.audit_logs from anon;
revoke insert,update,delete,truncate,references,trigger on public.audit_logs from authenticated;
grant select on public.audit_logs to authenticated;
