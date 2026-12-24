# AhplaX — Research Beyond The Market

**Built in Bangladesh, Designed for the World.**

AhplaX is a responsive crypto trust-intelligence and research platform prototype. The visual system is **Obsidian + Copper**.

## Live prototype features

- Responsive desktop dashboard and dedicated mobile layout.
- Top 100 crypto asset explorer using CoinGecko market data.
- Search by coin name or ticker.
- Sort by market capitalization, price, 24-hour volume, and 24-hour change.
- Paginated explorer (25 assets per page).
- Local browser watchlist with save/remove controls (no account sync).
- Side-by-side comparison for up to four market assets.
- Global market capitalization, reported 24-hour volume, BTC dominance, and active-asset count.
- Market feed refreshes periodically; the page reports when data cannot be loaded.
- Research sections for Trust Intelligence, Risk Analysis, Tokenomics, Security & Audit, Research, Education, and Insights.
- No sample prices or fabricated trust scores are displayed.

## Current limitations

This is still a front-end prototype. It does **not** yet include:

- A connected database or backend (a starter Supabase schema is now included, but has not been applied to a live project).
- User accounts, secure sign-in, cross-device watchlist sync, or notifications. The current watchlist is browser-local only.
- A fully configured admin dashboard until a Supabase project is connected and configured. An initial role-guarded admin MVP is now present at `/admin/` and supports project creation/listing after setup.
- Historical market charts.
- Independently researched project assessments or published Trust Scores.
- Automated on-chain security verification.

Do not enter passwords, API keys, or sensitive personal information into this prototype.

## Run locally

1. Clone or download this repository.
2. Open `index.html` in a modern browser.
3. The site loads `assets/style.css` and `assets/app.js`.

No build step is required for this static prototype.

## Market data and attribution

Market data is requested from the public CoinGecko API using the `/global` and `/coins/markets` endpoints. AhplaX does not own or independently verify this market feed. Data may be delayed, rate-limited, or unavailable. The keyless public API has shared, IP-based rate limits, so reliability is not guaranteed.

- Data provider: [CoinGecko](https://www.coingecko.com/)
- API documentation: [CoinGecko API Docs](https://docs.coingecko.com/)
- The market feed is informational and is not an AhplaX trust rating.

No API key is embedded in the public frontend. If a key is introduced later, requests must be routed through a secure backend and the secret must never be committed to this repository.

## Trust Intelligence research standards

- Never fabricate scores, sources, audits, team details, or security claims.
- Missing evidence is not proof of fraud.
- Each future assessment should show source links, explanations, reviewer, last-verified date, review history, confidence, and limitations.
- A trust score is not a guarantee of safety, legitimacy, or returns.
- Market capitalization and price performance must never be presented as a trust score.

### Proposed score dimensions

| Dimension | Proposed weight |
|---|---:|
| Transparency | 20% |
| Security evidence | 20% |
| Tokenomics | 15% |
| Team verification | 15% |
| Development activity | 15% |
| Documentation | 15% |

These weights are a draft proposal, not a validated rating methodology. They must be tested, documented, and approved before any live scoring begins. Until then, projects should remain **Not assessed**.

## Database foundation

A starter Supabase/PostgreSQL migration is available at `supabase/migrations/0001_initial_schema.sql`. An initial Supabase Auth + role-guarded admin MVP is available at `/admin/` (project list/create only after configuration). See `docs/ADMIN_SETUP.md` for setup steps. It defines projects, evidence sources, assessment versions, score dimensions, risk findings, profiles, role checks, and row-level security policies. Supporting documents are in `docs/`:

- `RESEARCH_METHODOLOGY.md` — draft evidence-first assessment process and proposed dimensions.
- `SECURITY.md` — authentication, role, secret-management, and RLS guardrails.
- `ROADMAP.md` — phased delivery plan.
- `FEATURE_STATUS.md` — implemented features, limitations, and data-integrity rules.
- `DEPLOYMENT.md` — GitHub Pages workflow setup and verification.

**Important:** these files are repository assets only. No Supabase project is connected, the migration has not been applied, and no admin dashboard or live trust-score workflow exists yet.

## Security and deployment notes

- Keep the repository free of passwords, tokens, private keys, and API secrets.
- Do not add an admin interface until authentication, authorization, input validation, audit logging, and server-side data protection are implemented.
- Review dependencies and test the site on desktop and mobile before public launch.
- GitHub Pages: set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The `.github/workflows/pages.yml` workflow validates and deploys on pushes to `main`. See `docs/DEPLOYMENT.md` for details. Deployment is not confirmed until the Actions run succeeds.

## Roadmap

1. Validate and publish the assessment methodology.
2. Build sourced project profiles and evidence records.
3. Add a database-backed research workflow.
4. Complete and security-test the admin dashboard, evidence workflow, assessment editor and audit trail.
5. Add historical market data and charts with source attribution.
6. Test accessibility, security, and responsive behavior.

## Technology

Frontend: HTML, CSS, and vanilla JavaScript. Backend: Supabase Auth and PostgreSQL with RLS and workflow triggers. The public site still has no database-backed project research pages.

## Disclaimer

AhplaX is an educational research project. It does not provide trading execution, custody, buy/sell signals, or promised returns. Research can be incomplete or become outdated. Always verify primary sources independently.


## Methodology v1.0 indicator review
The current database includes migrations 0004–0010: 30 indicator-level evidence reviews, draft readiness preview, staff roles, Research Lead assignments, append-only independent approvals, database-enforced publication checks, helper-function hardening, and locked assessment transitions. The approval workflow requires three distinct people: preparer, independent reviewer, and Research Lead. No project has yet been independently assessed or published.
