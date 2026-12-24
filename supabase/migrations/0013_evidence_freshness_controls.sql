-- Evidence freshness controls.
-- Reviewers set a source-specific review deadline; AhplaX does not invent a universal expiry period.

alter table public.evidence_sources
  add column if not exists review_due_at timestamptz;

create or replace function public.ahplax_guard_verified_evidence_freshness()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'verified'::public.evidence_status then
    if new.checked_at is null or new.reviewed_by is null or new.review_due_at is null then
      raise exception 'Verified evidence requires a reviewer, verification timestamp, and review due date.';
    end if;
    if new.review_due_at <= now() then
      raise exception 'The evidence review due date must be in the future.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_verified_evidence_freshness on public.evidence_sources;
create trigger guard_verified_evidence_freshness
before insert or update on public.evidence_sources
for each row execute function public.ahplax_guard_verified_evidence_freshness();

create or replace function public.ahplax_guard_indicator_evidence_freshness()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status public.evidence_status;
  v_due_at timestamptz;
begin
  if new.evidence_source_id is null then
    return new;
  end if;
  select e.status, e.review_due_at into v_status, v_due_at
    from public.evidence_sources e where e.id = new.evidence_source_id;
  if v_status is distinct from 'verified'::public.evidence_status then
    raise exception 'Indicator evidence must be verified.';
  end if;
  if v_due_at is null or v_due_at <= now() then
    raise exception 'Indicator evidence is stale or has no review due date. Re-verify the source first.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_indicator_evidence_freshness on public.assessment_indicator_reviews;
create trigger guard_indicator_evidence_freshness
before insert or update on public.assessment_indicator_reviews
for each row execute function public.ahplax_guard_indicator_evidence_freshness();

create or replace function public.ahplax_guard_assessment_evidence_freshness()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_linked_count integer;
  v_stale_count integer;
begin
  if not (
    (old.status = 'draft'::public.assessment_status and new.status = 'in_review'::public.assessment_status)
    or
    (old.status = 'in_review'::public.assessment_status and new.status = 'published'::public.assessment_status)
  ) then return new; end if;

  select count(*),
         count(*) filter (where e.id is null
                           or e.status is distinct from 'verified'::public.evidence_status
                           or e.review_due_at is null
                           or e.review_due_at <= now())
    into v_linked_count, v_stale_count
    from public.assessment_indicator_reviews r
    left join public.evidence_sources e on e.id = r.evidence_source_id
   where r.assessment_id = new.id and r.rating is not null;

  if v_linked_count <> 30 then
    raise exception 'Evidence freshness check requires all 30 rated indicators; found %.', v_linked_count;
  end if;
  if v_stale_count > 0 then
    raise exception 'Cannot submit or publish: % indicator evidence source(s) are overdue or not verified. Re-verify them first.', v_stale_count;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_assessment_evidence_freshness on public.assessments;
create trigger guard_assessment_evidence_freshness
before update of status on public.assessments
for each row execute function public.ahplax_guard_assessment_evidence_freshness();

comment on column public.evidence_sources.review_due_at is
  'Reviewer-set deadline for the next source review; verified evidence is unusable after this timestamp until re-verified.';
