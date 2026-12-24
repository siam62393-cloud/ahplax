# AhplaX — Research Beyond The Market

**Built in Bangladesh, Designed for the World.**

AhplaX is a responsive crypto trust-intelligence and research platform prototype. Its visual system is **Obsidian + Copper**.

## Live platform

- Responsive desktop dashboard and dedicated mobile navigation.
- Top 100 crypto asset explorer using CoinGecko market data, with search, sorting, pagination and a Top 10 dashboard list.
- Public Tokenomics Intelligence page with top-20 circulating/total/max supply and FDV fields from CoinGecko.
- Evidence-gated Token Unlock Calendar with month view, date ranges, token amounts, allocation labels, source links, precision and review freshness checks; the initial feed is intentionally empty because no events have passed independent review.
- Tokenomist integration-ready information panel with API/licensing status and source links; no Tokenomist API data is shown until public redistribution rights and secure server-side credentials are configured.
- Search by coin name or ticker, sorting, and pagination.
- Browser-local watchlist and market-data comparison (no account sync).
- Global market capitalization, reported 24-hour volume, BTC dominance and active-asset count.
- Supabase Auth + PostgreSQL Admin Console with role-based access and Row Level Security.
- Evidence manager, project profiles, risk register and 30-indicator Trust Assessment workflow.
- Three-person publication process: preparer, independent reviewer and Research Lead.
- Public Research Library at `/research/` for published projects and assessments only.

## Top 20 crypto research coverage

AhplaX now stores 20 draft research profiles based on a CoinGecko-derived market-cap snapshot from 24 December 2026 (UTC). The set includes native network assets, stablecoins, ecosystem tokens and a tokenized consumer-credit asset, each classified according to its actual structure. The database contains 55 attached official-source evidence records; all remain pending independent review. No profile is published and no Trust Score has been assigned. See [Top 20 Research Profiles and Evidence Register](docs/TOP_20_RESEARCH_PROFILES_2026-12-24.md).

## Public research and Trust Scores

The Research Library displays only published project profiles and published assessments. It includes assessment summaries, dimension scores, indicator-level rationale, verified evidence links and disclosed risk findings. Draft and in-review material remains private through database policies.

No project has been independently researched or rated yet in the live database. Therefore, the public library may show no published research until a genuine assessment completes the required review and publication workflow. **Do not seed fabricated project data, evidence, audits, team details or scores.**

AhplaX Trust Score Methodology v1.0 is a proposed framework pending pilot validation and independent approval. Its six proposed dimensions are Transparency (20%), Security Evidence (20%), Tokenomics (15%), Team Verification (15%), Development Activity (15%) and Documentation (15%). The methodology's predictive validity has not been empirically established. Missing evidence is unknown, not zero and not proof of fraud. A score is not a guarantee of safety, legitimacy or returns.

## Admin Console and setup

- Admin Console: `/admin/`
- Setup guide: [docs/ADMIN_SETUP.md](docs/ADMIN_SETUP.md)
- Methodology: [docs/RESEARCH_METHODOLOGY.md](docs/RESEARCH_METHODOLOGY.md)
- Feature status: [docs/FEATURE_STATUS.md](docs/FEATURE_STATUS.md)
- Deployment guide: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

The live backend uses Supabase Auth and PostgreSQL with RLS and database-enforced workflow triggers. Migrations `0001`–`0011` are included in `supabase/migrations/`; apply any not-yet-applied migration in numerical order. Migration 0011 permits public indicator-level reads only for published assessments belonging to published projects. Never place a Supabase service-role/secret key in browser code or GitHub.

The publication workflow requires three different people for each assessment: the preparer, independent reviewer and Research Lead. The current project has one admin account and no completed project assessments, so the full process still needs separate staff accounts and genuine research evidence.

## Market data

Market data is requested from the public CoinGecko API. AhplaX does not own or independently verify this market feed. Data may be delayed, rate-limited or unavailable. Market data is not a Trust Score.

- Provider: [CoinGecko](https://www.coingecko.com/)
- [CoinGecko API documentation](https://docs.coingecko.com/)

## Tokenomics and Tokenomist status

See [Token Unlock Calendar Data Contract](docs/TOKEN_UNLOCK_CALENDAR.md). The public calendar excludes records unless the project is marked verified, the event is independently reviewed, the date and amount are valid, source evidence is current and the reviewer deadline has not expired. The current feed contains zero verified events; no sample unlock dates or amounts are shown.

See [Tokenomics Data Integration](docs/TOKENOMICS_DATA_INTEGRATION.md). CoinGecko supply fields are market-provider data, not Tokenomist unlock data. Tokenomist's API is not connected. Public redistribution requires an appropriate licence; no API key is exposed in browser code.

## Current limitations

- Historical price charts are not connected.
- Evidence freshness / expiry enforcement is not automatic.
- Public project pages show only published data; there are currently no published assessments.
- Independent security testing, MFA enrollment flow, monitoring, backups and formal penetration testing remain outstanding.
- Watchlist is browser-local; no account sync or alerts.
- PDF reports, developer API and academy course delivery are not implemented.

## Run locally

1. Clone or download the repository.
2. Open `index.html` in a modern browser.
3. For Supabase-backed Admin and Research Library features, configure the public project URL and publishable key in `assets/supabase-config.js`. Never use a service-role or secret key in the browser.

## Disclaimer

AhplaX is an educational research project. It does not provide trading execution, custody, buy/sell signals, investment solicitation or promised returns. Research can be incomplete or become outdated. Verify primary sources independently.
