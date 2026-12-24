# AhplaX Feature Status

## Available in the current front-end prototype
- Responsive dashboard and mobile navigation.
- CoinGecko market overview, Top 10 dashboard list and Top 100 explorer, search, sorting and pagination.
- Tokenomics Intelligence page with top-20 supply / FDV table from CoinGecko and explicit missing-value handling.
- Evidence-gated Token Unlock Calendar with month navigation, date-range filtering, allocation-level event cards, source links, timing precision and freshness/reviewer metadata checks. Initial public feed is empty because no unlock events have passed independent review.
- Tokenomist information panel and API integration/licensing documentation; actual Tokenomist unlock/allocation/emission data is not connected pending public redistribution rights and secure server-side setup.
- Browser-local watchlist and market-data comparison.
- Trust methodology and research disclosure pages.
- Supabase Admin Console with draft projects, evidence submission/review, risk findings and assessment drafts.
- Public Research Library at `/research/` with published project profiles and assessment detail pages.
- Methodology v1.0 indicator review panel: 30 indicators, 0–4 ratings, rationale and verified same-project evidence.
- Draft-only v1.0 readiness preview; preview is not saved, certified or published.
- Staff role management for existing Auth profiles (reader, reviewer, administrator).
- Research Lead assignment and two-stage assessment approval history.
- Database-enforced assessment workflow: draft → in_review → published; three distinct people are required (preparer, independent reviewer, Research Lead).
- Database publication gate checks all 30 rated indicators, verified same-project evidence, reviewer-set freshness deadlines, active approval eligibility, published project status and unresolved critical risks. The database calculates the final score on publication.
- Evidence freshness controls: reviewer-set review_due_at, stale evidence warnings and re-verification in Admin Console; database blocks stale evidence from indicator review, submission and publication. Public Research Library hides published scores when linked evidence is overdue or freshness cannot be confirmed.
- Evidence change history: database trigger writes append-only audit events for evidence submission, metadata/status changes and deletion, including reviewer, verification timestamp, review deadline and notes. Only administrators can read the history; browser roles cannot insert, update or delete audit records.
- Admin Evidence Freshness Overview: live database counts for verified/current evidence, deadlines due within 30 days, stale or missing deadlines, and pending review; reviewer-set deadlines remain authoritative.
- Approval records are append-only; a rejected assessment version cannot be published and requires a new version.
- Assessment insertions are forced to start as drafts; assessment content is locked after submission and published records cannot be edited (only withdrawn).

## Trust Score automated QA
- pgTAP regression suite: `supabase/tests/trust_score_qa.sql`.
- GitHub Actions workflow: `.github/workflows/trust-score-qa.yml`; runs on pushes and pull requests that change Supabase files, and can be started manually.
- Coverage: 30-indicator parity between preview and publication functions, six dimension weights and 100% total, missing evidence, expired evidence, wrong-project evidence, pending evidence, unknown vs. evidence-backed zero, rating range 0–4, 57.5 weighted fixture, one-decimal rounding boundaries, and incomplete-assessment blocking.
- Fix included: draft preview now requires linked evidence `review_due_at > now()`; expired evidence cannot contribute to preview readiness or score.
- QA was run against the connected database in a rolled-back transaction: all 15 pgTAP assertions passed; no fixture records were persisted.
- GitHub Actions run `51508219526` completed successfully on commit `36052486e0232bb3939dd3585095217bd3ab808b`: clean local database startup, all migrations through `0015`, and all 15 pgTAP assertions passed (`Result: PASS`).

## Top 20 research coverage
- 20 draft project profiles stored in Supabase from the 24 December 2026 market-cap snapshot; categories distinguish native networks, stablecoins, ecosystem tokens and tokenized consumer-credit assets.
- 59 official-source evidence records are attached across all 20 profiles; all 59 are pending independent review, with 0 verified.
- No Top 20 profile is published and no Trust Score is assigned. Public Research Library remains restricted to published, reviewed material.
- Detailed profiles, source links, scope notes and review requirements: `docs/TOP_20_RESEARCH_PROFILES_2026-12-24.md`.

## Methodology status
- AhplaX Trust Score Methodology v1.0 is documented in docs/RESEARCH_METHODOLOGY.md.
- Status: Proposed v1.0 — pilot validation and independent methodology approval still pending.
- The software workflow enforces evidence and approval rules, but does not establish that the methodology is empirically predictive or independently validated.
- No project has been researched or rated yet. The live database currently has no published project assessments.

## Not yet implemented
- Tokenomist API ingestion/proxy and public unlock/vesting/emission dataset (requires appropriate redistribution licence and server-side API secret).
- Admin-side unlock-event submission and independent-review workflow for populating the public JSON feed; current calendar applies client-side eligibility filters but its static feed is maintained through reviewed repository changes.
- Public Research Library is implemented; no project assessment has yet been published in the live database, so no Trust Score pages are populated.
- Scheduled reminders and background expiry notifications (freshness is evaluated dynamically; no arbitrary global evidence lifetime is assumed).
- Public display of approval identities and approval comments.
- Independent security testing, MFA enrollment flow, monitoring, backups and production hardening.
- Account-based watchlist sync and alerts.
- PDF report generation, developer API and academy course delivery.

## Data integrity rules
- Never use market capitalization, price movement or popularity as a substitute for a trust assessment.
- Never fabricate project identities, audit reports, team verification, evidence or scores.
- Display a clear unavailable / not assessed state when evidence is insufficient.
- Keep source URLs, reviewer, verification date, methodology version and limitations with every published assessment.
- Missing evidence is unknown, not a zero score and not proof of fraud.
- A Trust Score is a research summary, not a guarantee of safety or returns.

## Watchlist and comparison limitations
The current watchlist uses browser localStorage and stays on this device/browser. It is not an account feature and may be cleared by browser settings. Comparison currently shows market data only; trust and risk comparisons require reviewed project assessments.
