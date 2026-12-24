create or replace function public.ahplax_guard_token_unlock_candidate()
returns trigger language plpgsql set search_path=''
as $$
declare v_project_ticker text; v_role public.ahplax_role; v_source public.evidence_sources%rowtype;
begin
 select p.ticker into v_project_ticker from public.projects p where p.id=new.project_id;
 if v_project_ticker is null or upper(v_project_ticker)<>upper(new.ticker) or upper(coalesce(new.provider_symbol,''))<>upper(new.ticker) then
  raise exception 'Candidate AhplaX project ticker and Tokenomist provider symbol must both match exactly.';
 end if;
 if tg_op='INSERT' then
  if new.imported_by is distinct from (select auth.uid()) or new.status<>'pending_review' or new.public_eligible is distinct from false or new.reviewed_by is not null then
   raise exception 'Candidates must be imported by the signed-in administrator as pending and non-public.';
  end if;
  return new;
 end if;
 if row(new.candidate_key,new.project_id,new.ticker,new.provider_project_name,new.provider_symbol,new.tokenomist_token_id,new.unlock_date,new.token_amount,new.allocation_breakdown,new.precision,new.source_type,new.provider_updated_at,new.provider,new.source_url_snapshot,new.retrieved_at,new.imported_by,new.public_eligible)
  is distinct from row(old.candidate_key,old.project_id,old.ticker,old.provider_project_name,old.provider_symbol,old.tokenomist_token_id,old.unlock_date,old.token_amount,old.allocation_breakdown,old.precision,old.source_type,old.provider_updated_at,old.provider,old.source_url_snapshot,old.retrieved_at,old.imported_by,old.public_eligible) then
  raise exception 'Imported Tokenomist candidate facts are immutable; import a new provider snapshot instead.';
 end if;
 if old.status<>'pending_review' or new.status not in ('approved','rejected') then raise exception 'Only pending candidates can receive one final review decision.'; end if;
 if new.reviewed_by is distinct from (select auth.uid()) or new.reviewed_by=old.imported_by then raise exception 'A different authenticated reviewer must decide this candidate.'; end if;
 select p.role into v_role from public.profiles p where p.id=(select auth.uid());
 if v_role is null or v_role not in ('admin'::public.ahplax_role,'reviewer'::public.ahplax_role) then raise exception 'Only an authorized reviewer or administrator may decide candidates.'; end if;
 if new.reviewed_at is null then raise exception 'Review timestamp is required.'; end if;
 if not exists(select 1 from public.token_unlock_review_decisions d where d.candidate_id=old.id and d.reviewer_id=(select auth.uid()) and d.decision=new.status and d.evidence_source_id is not distinct from new.evidence_source_id) then
  raise exception 'A matching append-only reviewer decision must be recorded before the candidate status changes.';
 end if;
 if new.status='approved' then
  if new.evidence_source_id is null or new.review_due_at is null or new.review_due_at<=now() then raise exception 'Approval requires same-project current Tokenomist source evidence and a future review deadline.'; end if;
  select * into v_source from public.evidence_sources e where e.id=new.evidence_source_id and e.project_id=new.project_id;
  if not found or v_source.status<>'verified' or v_source.checked_at is null or v_source.review_due_at is null or v_source.review_due_at<=now()
   or not(lower(coalesce(v_source.publisher,'')) like '%tokenomist%' or lower(v_source.source_url) ~ '^https://([a-z0-9-]+\.)?tokenomist\.ai/') then
   raise exception 'Approval requires current verified Tokenomist source evidence linked to the same project.';
  end if;
 else
  if new.evidence_source_id is not null or new.review_due_at is not null then raise exception 'Rejected candidates cannot carry an approval evidence link or review deadline.'; end if;
 end if;
 new.updated_at:=now(); return new;
end;
$$;