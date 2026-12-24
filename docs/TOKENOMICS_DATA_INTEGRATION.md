# Tokenomics Data Integration

## Public UI status

The public Tokenomics page now separates:
- CoinGecko market/supply fields (circulating supply, total supply, maximum supply and fully diluted valuation) for the top 20 assets by market capitalization.
- Tokenomist allocation, unlock, vesting and emission research, which is **not connected** yet.

The dashboard's Top 10 list and Explore Projects Top 100 list use CoinGecko market-cap ranking. Market data is informational and is not an AhplaX Trust Score.

## Tokenomist integration gate

Tokenomist's API uses the `x-api-key` request header and exposes token lists, allocations, unlock events and emission datasets. Do not put an API key in `index.html`, `assets/app.js`, or any other browser-delivered file.

Before enabling Tokenomist data on the public website:
1. Obtain written permission / a licence that explicitly permits public display and redistribution on AhplaX.
2. Confirm the permitted datasets, caching, attribution, refresh frequency and retention with Tokenomist.
3. Store the API key as a server-side secret only.
4. Implement a server-side proxy or scheduled ingestion job with rate limits and schema validation.
5. Preserve source timestamps, source update dates, token identifiers, allocation categories and methodology/precision notes.
6. Display stale/unavailable states; never invent unlock dates or amounts.
7. Independently reconcile material vesting claims with official project token documentation where available.

Tokenomist pricing/plan information distinguishes internal-use API plans from enterprise custom licensing for redistribution. Standard and Elite API access do not themselves grant client-facing redistribution rights. AhplaX must not assume a personal or internal-use subscription is sufficient for a public data feed.

## Current implementation

- The public page links to Tokenomist and its API documentation.
- The public page clearly says the Tokenomist API is not connected.
- No Tokenomist unlock events, allocations or emission values are fabricated or displayed.
- The public page uses CoinGecko market data for the supply table, and labels it as CoinGecko data, not Tokenomist.
- Missing provider values are displayed as an em dash, not zero.

## Sources

- Tokenomist API overview: https://docs.tokenomist.ai/overview
- Tokenomist API pricing/licensing: https://tokenomist.ai/pricing
- Tokenomist CSV/data access notes: https://docs.tokenomist.ai/csv-download
- CoinGecko markets endpoint: https://docs.coingecko.com/reference/coins-markets
- CoinGecko API endpoint overview: https://docs.coingecko.com/reference/endpoint-overview

## Important limitations

Token supply fields from an aggregator can be incomplete or estimated. A maximum supply may be undefined. Fully diluted valuation is a derived market metric and should not be interpreted as a forecast or valuation recommendation. A scheduled unlock is not proof that tokens were actually released. All public research must preserve dates, source links, scope and uncertainty.
