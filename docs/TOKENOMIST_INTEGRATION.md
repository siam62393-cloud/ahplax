# Tokenomist integration — AhplaX

## Current state
- Public calendar uses `data/token-unlocks.json` and an evidence-gated renderer.
- Feed is intentionally empty until redistribution rights are confirmed.
- Current feed metadata: `provider=Tokenomist API`, `integration_status=awaiting_commercial_redistribution_license`.
- No API key or credential is stored in the repository or browser.

## Licence gate
Tokenomist's published API documentation states that Standard and Elite API data are for internal use and do not include redistribution rights; commercial redistribution is offered through a custom enterprise arrangement. A personal-use Pro subscription is not permission to display the data publicly on AhplaX.

Before enabling public sync, AhplaX must obtain written permission that explicitly covers:
1. Public display / redistribution on AhplaX's website.
2. The exact datasets (unlock events and allocation breakdowns).
3. Attribution and source-link requirements.
4. Caching, update frequency, retention and derived-data terms.

## Secure integration design
1. Store the API key only as a GitHub Actions secret named `TOKENOMIST_API_KEY` (never in HTML, JS, JSON, commits or logs).
2. Add a separate repository variable `TOKENOMIST_PUBLIC_REDISTRIBUTION_APPROVED=true` only after the licence is signed and scope confirmed.
3. Scheduled workflow calls Tokenomist API from a server-side runner using `x-api-key`; never from a browser.
4. Map provider token IDs to AhplaX project IDs using an explicit reviewed mapping.
5. Validate UTC timestamps, positive amounts, allocations, precision and source metadata.
6. Store provider attribution and retrieval timestamp.
7. Require an independent AhplaX reviewer, review deadline and current source evidence before publishing an event.
8. Fail closed: missing key, missing approval, API errors, schema drift or stale evidence must not publish events.

## Public event contract
The renderer currently requires each event to contain:
`event_id`, `project_id`, `project_name`, `symbol`, `project_verified`,
`unlock_date`, `token_amount`, `allocation`, `source_url`, `source_type`,
`precision`, `review_status`, `source_checked_at`, `reviewed_at`,
`review_due_at`, and `reviewer_id`.

Provider data is an input to research, not an automatic verification decision. Importing data must never set `review_status=verified` or invent a reviewer identity.

## Official references
- API overview: https://docs.tokenomist.ai/overview
- API introduction and plan restrictions: https://docs.unlocks.app/api-documents/introduction
- Pricing / licence tiers: https://tokenomist.ai/pricing
