-- Link every trust-dimension review to the verified evidence it relies on.
-- Apply this migration in Supabase SQL Editor after 0001_initial_schema.sql.

alter table public.assessment_dimensions
  add column if not exists evidence_source_id uuid
  references public.evidence_sources(id) on delete restrict;

create index if not exists assessment_dimensions_evidence_idx
  on public.assessment_dimensions(evidence_source_id);

create or replace function public.ahplax_validate_dimension_evidence()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  evidence_project uuid;
  evidence_state public.evidence_status;
  assessment_project uuid;
begin
  select e.project_id, e.status
    into evidence_project, evidence_state
    from public.evidence_sources e
   where e.id = new.evidence_source_id;

  select a.project_id
    into assessment_project
    from public.assessments a
   where a.id = new.assessment_id;

  if new.evidence_source_id is null then
    raise exception 'A verified evidence source is required for every scored dimension.';
  end if;
  if evidence_state is distinct from 'verified'::public.evidence_status then
    raise exception 'Dimension evidence must have verified status.';
  end if;
  if evidence_project is distinct from assessment_project then
    raise exception 'Dimension evidence must belong to the same project as the assessment.';
  end if;
  return new;
end;
$$;

drop trigger if exists validate_dimension_evidence on public.assessment_dimensions;
create trigger validate_dimension_evidence
before insert or update of assessment_id, evidence_source_id
on public.assessment_dimensions
for each row execute procedure public.ahplax_validate_dimension_evidence();
