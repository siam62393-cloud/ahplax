begin;
select plan(15);

select has_column('public','evidence_sources','requires_independent_review','security evidence can be flagged for independent review');
select has_column('public','evidence_sources','review_scope','review scope is stored');
select has_column('public','evidence_sources','report_date','report date is stored');
select has_column('public','evidence_sources','code_version','affected code version is stored');
select has_column('public','evidence_sources','findings_summary','findings summary is stored');
select has_column('public','evidence_sources','remediation_status','remediation status is stored');
select has_table('public','evidence_review_decisions','append-only evidence review decision ledger exists');
select has_trigger('public','evidence_sources','guard_independent_evidence_review','independent reviewer guard is installed');
select has_trigger('public','evidence_sources','log_evidence_review_decision','review decisions are written to the audit ledger');
select ok(
  (select relrowsecurity from pg_class where oid='public.evidence_review_decisions'::regclass),
  'review decision ledger has row level security enabled'
);
select has_policy('public','evidence_review_decisions','Staff read evidence review decisions','SELECT');
select ok(has_table_privilege('authenticated','public.evidence_review_decisions','SELECT'),'staff can read review decisions');
select ok(not has_table_privilege('authenticated','public.evidence_review_decisions','INSERT'),'clients cannot insert forged review decisions');
select ok(not has_table_privilege('authenticated','public.evidence_review_decisions','UPDATE'),'clients cannot alter review history');
select ok(not has_table_privilege('authenticated','public.evidence_review_decisions','DELETE'),'clients cannot delete review history');

select * from finish();
rollback;
