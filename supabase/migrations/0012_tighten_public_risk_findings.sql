-- Defense in depth: expose risk findings only when both their assessment and project are published.
drop policy if exists "Public read findings of published assessments" on public.risk_findings;
create policy "Public read findings of published assessments"
  on public.risk_findings
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.assessments a
      join public.projects p on p.id = a.project_id
      where a.id = risk_findings.assessment_id
        and a.status = 'published'
        and p.status = 'published'
    )
  );
