# AhplaX Feature Status

## Available in the current front-end prototype
- Responsive dashboard and mobile navigation.
- Branded GitHub Pages 404 page.
- GitHub Actions checks for JavaScript syntax and required site files before deployment.
- CoinGecko market overview and Top 100 explorer.
- Search, sorting and pagination.
- Browser-local watchlist: users can save and remove assets on the current device.
- Market-data comparison for up to four selected assets.
- Trust methodology and research disclosure pages.
- Admin Console: draft projects, pending evidence submission and review, assessment drafts, risk findings, and evidence-linked dimension reviews.
- Draft-only Trust Score readiness check and weighted preview (requires migrations 0001–0003); preview is not saved, certified or published.

## Not yet implemented
- Account-based watchlist sync and alerts.
- Project profiles backed by independently reviewed research.
- Live Trust Intelligence scores and risk ratings.
- Assessment approval and public publishing remain unavailable.
- Independent security testing, MFA enrollment flow, monitoring, backups, and production hardening.
- PDF report generation, developer API and academy course delivery.

## Data integrity rules
- Never use market capitalization, price movement or popularity as a substitute for a trust assessment.
- Never fabricate project identities, audit reports, team verification, evidence or scores.
- Display a clear unavailable / not assessed state when evidence is insufficient.
- Keep source URLs, reviewer, verification date, methodology version and limitations with every published assessment.
- Treat third-party market data as approximate and subject to provider availability and rate limits.

## Watchlist and comparison limitations
The current watchlist uses browser localStorage and stays on this device/browser. It is not an account feature and may be cleared by browser settings. Comparison currently shows market data only; trust and risk comparisons will require reviewed project assessments.
