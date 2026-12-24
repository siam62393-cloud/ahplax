# Licensed Tokenomist API sync

This integration is deliberately fail-closed and does not auto-publish provider data into the public calendar.

## Required repository configuration

After AhplaX has a signed Tokenomist agreement explicitly granting commercial redistribution and product display for this public website, configure:

- Repository **Settings → Secrets and variables → Actions → Variables**:
  - `TOKENOMIST_PUBLIC_REDISTRIBUTION_APPROVED=true`
- Repository **Settings → Secrets and variables → Actions → Secrets**:
  - `TOKENOMIST_API_KEY` = API key issued for the licensed enterprise arrangement.

Do not use Pro, Standard API or Elite API credentials as a substitute for commercial display rights. Current published terms reserve Product Display and redistribution for an Enterprise plan / separate agreement.

## What the scheduled workflow does

- Runs daily at 03:17 UTC or by manual dispatch.
- Uses server-side GitHub Actions only; the API key is never shipped to browser code.
- Calls `GET /v4/token/list`, then `GET /v4/unlock/events?tokenId=...&start=...&end=...`.
- Maps only unique exact ticker matches for AhplaX Top 20; ambiguous or missing matches are reported and skipped.
- Fetches the next 365 days of cliff unlock events.
- Validates timestamps and positive amounts, preserves allocation breakdown, provider source label and update timestamp.
- Writes `data/token-unlock-candidates.json` as pending-review candidates.
- Does not write `data/token-unlocks.json`, assign reviewer identity, set a verified status, or publish events automatically.
- On missing credentials, absent licence approval, API errors, schema drift or zero valid events, fails closed and preserves the previous candidate file.

## Review and publication

Each candidate must be matched to the correct AhplaX project and checked against the underlying evidence. A separate authorized reviewer must complete the claim/evidence review workflow before an event can be promoted into the public calendar. Tokenomist API output alone is not independent evidence and is not an AhplaX verification decision.

## Official terms and API docs

- API overview: https://docs.tokenomist.ai/overview
- Unlock Events endpoint: https://api.tokenomist.ai/v4/unlock/events
- API access and data plan restrictions: https://docs.unlocks.app/api-documents/introduction
- Terms and Conditions: https://tokenomist.ai/terms
- Enterprise licensing: consulting@tokenomist.ai
