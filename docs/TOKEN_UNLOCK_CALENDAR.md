# Token Unlock Calendar — Data Contract

## Public display policy

The public calendar reads `data/token-unlocks.json`. It renders **only future unlock records** that satisfy every eligibility check in `assets/app.js`:

- `project_verified: true` — the project profile has completed AhplaX project verification and is public.
- `review_status: "verified"` — the unlock event has passed independent review.
- Valid future `unlock_date` (UTC date, YYYY-MM-DD or ISO timestamp).
- Positive numeric `token_amount`.
- Non-empty `project_name`, `symbol`, and `allocation`.
- HTTPS `source_url`, non-empty `source_type`, and `precision`.
- Valid `source_checked_at`, `reviewed_at`, and `review_due_at`; the review deadline must still be in the future.
- Non-empty `reviewer_id`.

A missing field, expired review, pending status, invalid source URL, unverified project, or past event excludes the record. Missing evidence is not interpreted as zero or as evidence of misconduct.

## JSON structure

Top-level fields:
- `schema_version`: currently `1.0`.
- `updated_at`: ISO 8601 timestamp or null.
- `source_policy`: public display policy summary.
- `events`: array of allocation-level unlock records.

Each event uses:

```json
{
  "event_id": "unique-stable-id",
  "project_id": "internal-project-id",
  "project_name": "Example Project",
  "symbol": "EXAMPLE",
  "project_verified": true,
  "unlock_date": "YYYY-MM-DD",
  "token_amount": 123456,
  "allocation": "Community",
  "source_url": "https://official-project-source.example/tokenomics",
  "source_type": "Official vesting contract / project documentation",
  "precision": "day",
  "review_status": "verified",
  "source_checked_at": "2026-12-24T00:00:00Z",
  "reviewed_at": "2026-12-24T00:00:00Z",
  "review_due_at": "2027-01-24T00:00:00Z",
  "reviewer_id": "internal-reviewer-id"
}
```

The example above is a schema illustration only. It is not a real event and must never be copied into the public feed as factual data.

## Review requirements

1. Confirm the project identity and token contract / chain.
2. Locate primary project documentation, a vesting contract, or another traceable source. Aggregator data can supplement but not silently replace primary evidence.
3. Confirm event date and amount. Record timing precision (`second`, `block`, `hour`, `day`, `week`, `month`, or `TBD`); TBD dates are not calendar events.
4. Record each allocation separately when a source provides an allocation breakdown. Do not invent allocation categories or split totals without evidence.
5. Compare the provider's cliff total with the sum of allocation rows; document any discrepancy and exclude unresolved records.
6. Have an independent reviewer (not the submitter) approve the event. Set `review_due_at` as a reviewer-controlled freshness deadline.
7. Re-check and update or remove records when project disclosures change. Expired records disappear automatically because the public UI checks the review deadline.

## Tokenomist

Tokenomist documents upcoming cliff unlock events with allocation breakdowns. Its API requires an API key. Its published plan matrix distinguishes personal/internal-use API access from a custom enterprise licence for commercial redistribution and product display. AhplaX has not been granted such a licence or configured a secure server-side API integration, so the calendar must not copy Tokenomist data into the public feed yet.

- API docs: https://docs.tokenomist.ai/overview
- Precision and assumptions: https://docs.tokenomist.ai/methodology/precision-and-assumption
- Pricing and licensing: https://tokenomist.ai/pricing

## Current live feed status

The initial feed intentionally contains zero events. The current AhplaX research database has no published project assessments and no independently verified unlock-event records. Do not fill this file with estimates, generic sample rows, or unreviewed project announcements.
