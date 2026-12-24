# Claim-Level Evidence Ledger

## Purpose

Every factual research statement must have its own claim record and one or more claim-to-source passage records. A project-level list of links is not sufficient to support a specific assertion.

## Data model

- `research_claims`: one testable factual statement, project, stable claim key, category, limitations and review state.
- `claim_evidence_passages`: exact evidence-source record, relation (`supports`, `contradicts`, `context`), page/section locator, short passage excerpt, interpretation and source-date snapshot.
- `claim_review_decisions`: append-only independent reviewer decision history.

Composite foreign keys require the claim and evidence source to belong to the same project. The source URL snapshot must match the linked evidence record's URL at capture time.

## Workflow

1. Staff creates a claim in Draft.
2. Staff attaches at least one supporting passage, with a precise locator and interpretation. Contradictory and contextual passages can also be attached.
3. Author submits the claim for independent review.
4. A different Reviewer/Admin evaluates the statement and all linked source records.
5. Verification is rejected by the database unless supporting evidence records are themselves Verified, have a check timestamp, and remain within their review deadline.
6. Reviewer records a rationale and future review deadline. A claim cannot be self-approved.
7. Review decisions are append-only. A reviewed claim is immutable; corrections require a new claim version/key.
8. Public access is limited to claims whose project is Published, claim is Verified/current, and linked evidence is Verified/current.

## Passage requirements

- HTTPS source URL must match the linked evidence record exactly.
- Record page, section, heading, paragraph or stable document locator.
- Keep the copied passage short (20–500 characters); avoid reproducing long copyrighted material.
- Explain exactly what the passage supports and what it does not establish.
- Record publication date where known. Access timestamp is captured automatically.
- A generic homepage, search result, audit directory or bug-bounty page must not be presented as a specific audit report.
- Source status remains governed by the existing evidence-source review workflow. Linking a passage does not verify its source.

## Categories

Overview, architecture, consensus, token utility, tokenomics, governance, security, adoption, risk and other.

## Admin Console

Open Admin Console → Claim-Level Evidence Ledger:
- Select project and create a Draft claim.
- Attach an evidence source already recorded for that same project.
- Enter exact passage, locator, relation and interpretation.
- Submit the claim for independent review.
- Reviewer who did not author the claim can Verify or Reject with rationale.

## Public API view

`public.published_research_claims` is a read-only, security-invoker view. It returns only verified claims and supporting/context passages where both the claim and source are current and the project is Published. Draft and pending material is not public.

## Current limitations and safeguards

- This change creates the data model and Admin Console workflow; it does not invent or bulk-import claim text or passages.
- Existing 59 Pending evidence sources have not been upgraded to Verified by this feature.
- No claim records are pre-populated. Research staff must decompose each profile into individual, testable claims and attach passages manually.
- Public Research Library pages have not yet been redesigned to render claim citations inline; the read-only view is ready for that integration.
- Supabase Auth leaked-password protection remains disabled according to the existing Security Advisor warning; this change does not alter that setting.
