-- Public readers can see indicator reviews only when the parent assessment and project are published.
grant select on public.assessment_indicator_reviews to anon, authenticated;
drop policy if exists "Public read indicator reviews for published assessments" on public.assessment_indicator_reviews;
create policy "Public read indicator reviews for published assessments"
  on public.assessment_indicator_reviews for select to anon, authenticated
  using (exists (
    select 1 from public.assessments a
    join public.projects p on p.id = a.project_id
    where a.id = assessment_indicator_reviews.assessment_id
      and a.status = 'published' and p.status = 'published'
  ));
