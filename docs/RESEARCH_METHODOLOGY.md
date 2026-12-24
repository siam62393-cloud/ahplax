# AhplaX Trust Score Methodology v1.0

**Version:** 1.0  
**Status:** Proposed standard — pilot validation and independent approval required before public ratings  
**Owner:** AhplaX Research  
**Applies to:** Public crypto projects and their associated protocols / tokens  
**Scoring range:** 0–100  
**Last updated:** 2026-12-24

> **Important:** An AhplaX Trust Score is an evidence-based research assessment at a stated point in time. It is not a certification, audit, guarantee of safety, legal opinion, or prediction of investment performance. It is not investment advice. A low score is not, by itself, proof of fraud. Missing evidence is an evidence gap, not proof of wrongdoing.

## 1. Purpose and principles

AhplaX assesses the quality, completeness, and verifiability of publicly available evidence about a crypto project. The methodology is designed to make the reasoning traceable and reproducible.

1. Prefer primary sources and independently verifiable records.
2. Assess claims, not popularity, market price, social-media sentiment, or promotional language.
3. Distinguish verified facts, project statements, reviewer interpretation, disputed claims, and unknowns.
4. Do not infer misconduct from anonymity, missing disclosure, or unavailable information alone.
5. Do not award points merely because a project publishes a claim; assess its specificity, consistency, and corroboration.
6. Keep Trust Score, Risk Register, Evidence Coverage, Confidence, and market metrics separate.
7. Preserve source links, reviewer notes, methodology version, timestamps, and revision history.
8. Apply the same criteria to comparable projects; document any justified exceptions.

## 2. Dimensions and weights

| Dimension | Weight | What it assesses |
|---|---:|---|
| Transparency | 20% | Clarity, consistency, and accountability of public disclosures |
| Security Evidence | 20% | Quality and currency of security assurance and operational controls |
| Tokenomics | 15% | Clarity and sustainability of token supply, allocation, incentives, and distribution |
| Team Verification | 15% | Verifiability of relevant roles, experience, responsibilities, and accountability |
| Development Activity | 15% | Verifiable engineering activity, maintenance, release practices, and issue handling |
| Documentation | 15% | Completeness, accuracy, usability, and maintenance of technical and project documentation |
| **Total** | **100%** | |

Weights are fixed for v1.0. Any future weight change requires a new methodology version, documented rationale, impact analysis, and approval. Weights must not be changed to improve an individual project's result.

## 3. Indicator framework

Each dimension has five indicators. Reviewers assess each indicator using the common 0–4 scale in Section 4. Indicators are equally weighted within their dimension unless a future version explicitly specifies otherwise.

### 3.1 Transparency — 20%

1. **Project disclosures:** Are the project's purpose, operating model, dependencies, and material claims clearly disclosed?
2. **Governance and decision-making:** Are governance processes, decision rights, and material changes explained?
3. **Treasury and material relationships:** Are relevant treasury, foundation, investor, partner, or conflict-of-interest disclosures available where applicable?
4. **Change and incident communication:** Are significant upgrades, incidents, and changes communicated with dates and meaningful explanations?
5. **Consistency and accountability:** Are public statements consistent across official channels, and is there a clear route for questions or corrections?

### 3.2 Security Evidence — 20%

1. **Independent security review:** Are relevant audit or review reports available, with scope, date, assessor identity, and affected code/version?
2. **Finding remediation:** Are material findings, severity, remediation status, and retest evidence disclosed?
3. **Privileged controls:** Is there verifiable information about admin keys, upgrade powers, multisigs, timelocks, and emergency controls where applicable?
4. **Operational security:** Is there evidence of vulnerability disclosure, bug bounty or security contact, monitoring, and incident response appropriate to the project's design?
5. **On-chain and deployment verification:** Can important contracts, deployments, and material configuration claims be checked against reliable on-chain records?

An audit's existence is not proof that a system is secure. Reviewers must inspect scope, date, exclusions, findings, and remediation. A review of one contract must not be represented as coverage of an entire protocol.

### 3.3 Tokenomics — 15%

1. **Supply and issuance:** Are circulating, total, maximum (if applicable), and issuance or inflation rules clearly explained?
2. **Allocation and vesting:** Are allocations, vesting schedules, cliffs, unlocks, and material beneficiary categories disclosed?
3. **Utility and value flows:** Are token functions, incentives, fees, and any claimed value-accrual mechanism described without unsupported promises?
4. **Distribution and concentration:** Is there sufficient reliable information to understand material concentration, treasury holdings, and distribution risks?
5. **Economic resilience:** Are incentive dependencies, emissions, dilution, liquidity dependencies, and foreseeable economic trade-offs discussed?

Market price, short-term returns, exchange listings, and trading volume do not earn Tokenomics points.

### 3.4 Team Verification — 15%

1. **Role clarity:** Are key responsibilities and decision-making roles identified clearly enough to assess accountability?
2. **Experience evidence:** Are relevant experience and credentials supported by reliable public records or attributable work?
3. **Responsibility and continuity:** Is there evidence of who maintains critical components and how responsibilities are handed over?
4. **Accountability:** Are official communication channels and appropriate routes for reporting concerns available?
5. **Disclosure and conflicts:** Are material affiliations, conflicts, and organizational relationships disclosed where relevant?

Do not penalize a project solely because contributors use pseudonyms or do not publish personal information. Score verifiability and accountability of roles, not personal exposure. Do not collect or publish private personal data.

### 3.5 Development Activity — 15%

1. **Repository authenticity:** Are relevant repositories attributable to the project and connected to deployed or documented components?
2. **Maintenance activity:** Is there meaningful, sustained maintenance rather than isolated or superficial commit volume?
3. **Release and change management:** Are releases, version changes, and material upgrades documented?
4. **Engineering quality signals:** Are tests, reviews, issue tracking, and contribution practices visible where appropriate?
5. **Issue and security response:** Is there evidence that material bugs, user-reported issues, and security concerns are triaged and addressed?

Commit counts, stars, forks, and automated activity must never be used alone as a proxy for quality or safety. A project may legitimately have low public repository activity; explain the architecture and evidence limitations.

### 3.6 Documentation — 15%

1. **Architecture and design:** Are system architecture, components, dependencies, and trust assumptions explained?
2. **User and protocol operation:** Are user-facing and protocol-operational instructions sufficiently clear?
3. **Developer documentation:** Are APIs, contract interfaces, integration guidance, and relevant technical references available where applicable?
4. **Risks and limitations:** Are known limitations, dependencies, failure modes, and material risks documented?
5. **Accuracy and maintenance:** Are documents versioned, dated, internally consistent, and aligned with the current implementation?

## 4. Indicator scoring scale

Use the same scale for every indicator. A score must be supported by a reviewer note and at least one relevant evidence record.

| Rating | Numeric value | Anchor |
|---|---:|---|
| Not evidenced / Unknown | Not scored | No adequate evidence, inaccessible source, or claim cannot be verified. This is not zero. |
| Materially deficient | 0 | Reliable evidence demonstrates the specific indicator is absent in a way that materially fails the stated criterion, or a serious unresolved contradiction exists. Do not use 0 merely because information is missing. |
| Weak | 1 | Limited, vague, outdated, or mostly self-asserted evidence; important gaps remain. |
| Partial | 2 | Some relevant evidence exists, but coverage, specificity, corroboration, or implementation is incomplete. |
| Good | 3 | Clear, reasonably current, relevant evidence supports the criterion, with only limited gaps. |
| Strong | 4 | Detailed, current, independently corroborated or directly verifiable evidence supports the criterion; limitations are explicitly understood. |

Convert a rated indicator to a percentage by multiplying its 0–4 value by 25. Thus 0, 1, 2, 3, and 4 map to 0, 25, 50, 75, and 100.

**Scoring safeguards**
- Unknown is null / not scored, never silently converted to 0, 2, or 4.
- A 0 requires affirmative, reliable evidence for the specific criterion and an explanation.
- Conflicting sources must be recorded and resolved or marked disputed; do not select only the favourable source.
- Do not award a 4 solely for a project's own assertion.
- A source link being marked verified means the reviewer checked the source and its relevance; it does not mean every claim on the source is independently proven.

## 5. Evidence quality and source handling

For every material claim, store:
- Project and linked dimension / indicator.
- Evidence title, direct URL, publisher or source owner.
- Source type: primary project source, on-chain record, independent assessment, reputable third-party record, or other.
- Publication date (if available), retrieval / checked date, and relevant version or block reference where applicable.
- Exact claim supported, reviewer interpretation, limitations, and any contradictory evidence.
- Review status, reviewer identity, and review note.

Prefer, in order where suitable:
1. Direct on-chain records, verified contract source, official governance proposals, and primary technical artifacts.
2. Independent audit / assessment reports with disclosed scope and methodology.
3. Official documentation, repositories, release notes, and attributable project disclosures.
4. Reputable third-party research and reporting for corroboration or context.

Social posts, promotional pages, influencer statements, anonymous claims, and search snippets are leads, not sufficient proof for material findings without corroboration.

A reviewer must not mark a source verified solely because the URL opens. Check publisher authenticity, relevance, date, scope, and whether the source actually supports the recorded claim.

## 6. Dimension score and coverage

Each dimension contains five equally weighted indicators.

- **Indicator score:** 0–100, derived from the 0–4 scale.
- **Dimension score:** arithmetic mean of the rated indicators in that dimension.
- **Dimension coverage:** number of rated indicators divided by five, expressed as a percentage.
- **Minimum dimension eligibility:** at least four of five indicators rated (80% coverage), and all indicators designated critical by the Research Lead for that dimension must be rated.
- If the minimum is not met, the dimension is **Insufficient evidence** and no dimension score is published.

If a dimension is eligible with one unknown indicator, calculate the mean only over rated indicators and show the 80% coverage prominently. Never present that score without its coverage.

For v1.0, the five indicators in each dimension are treated as critical for overall publication. Therefore, a dimension with 80% coverage may be displayed as a provisional dimension result in the research workspace, but it does **not** qualify for a public overall Trust Score until all five indicators are rated. This conservative publication gate prevents missing criteria from being hidden by averaging.

## 7. Overall Trust Score calculation

An overall score is calculated only when all six dimensions have complete indicator coverage (5/5 rated), all required evidence is verified, and the review / approval gates in Section 10 are satisfied.

For each dimension:
- Dimension score = sum of its five indicator percentages divided by 5.

Overall:
- Trust Score = (Transparency × 0.20) + (Security Evidence × 0.20) + (Tokenomics × 0.15) + (Team Verification × 0.15) + (Development Activity × 0.15) + (Documentation × 0.15).

Round only the final overall result to one decimal place. Retain full precision in stored calculations. Do not round individual indicator or dimension values before the final calculation.

If any dimension is incomplete, show **Not assessed — insufficient evidence** instead of calculating a public overall score. Do not renormalize the remaining weights to 100%.

## 8. Evidence Coverage and Confidence

These are separate from the Trust Score.

**Evidence Coverage** is the percentage of required indicators supported by evidence that has passed review. Report it overall and per dimension. For an overall public score under v1.0, required indicator coverage must be 100% across all six dimensions.

**Confidence label** describes the strength and reliability of the evidence base, not whether the project is safe:
- **High:** all required indicators have current, relevant evidence; key material claims are independently corroborated or directly verifiable; no material unresolved contradiction.
- **Moderate:** required indicators are covered, but a meaningful portion relies on attributable project disclosures or has limited independent corroboration.
- **Low:** material evidence is stale, weakly corroborated, disputed, or has significant limitations. A public overall score should normally be withheld until these limitations are resolved.
- **Not rated:** evidence is insufficient to form a defensible assessment.

The Research Lead must document the rationale for the confidence label. Do not derive confidence from the numerical Trust Score.

## 9. Risk Register — separate from Trust Score

Record material risks separately with:
- Finding title and factual description.
- Severity: Critical, High, Medium, or Low.
- Evidence link(s), affected component, and date observed.
- Status: Open, Mitigating, Resolved, or Disputed.
- Impact, likelihood rationale, remediation / response, and reviewer.

Risk findings are not automatically subtracted from the Trust Score. This avoids opaque double-counting and preserves the distinction between evidence quality and identified risk. However, an unresolved Critical security or integrity finding blocks publication until an independent reviewer documents why publication is appropriate. Any exception must be prominently disclosed and approved by the Research Lead.

Do not use labels such as “scam” or “fraud” unless supported by authoritative findings and legally reviewed wording. Describe evidence and uncertainty precisely.

## 10. Review and publication controls

Required workflow:
1. **Researcher prepares:** records sources, indicator ratings, rationale, limitations, and risk findings.
2. **Evidence review:** a reviewer verifies source authenticity, relevance, project linkage, and claim support.
3. **Independent assessment review:** a different qualified reviewer checks all six dimensions, calculations, evidence coverage, and risk register. The preparer cannot approve their own assessment.
4. **Research Lead approval:** approves methodology version, exceptions, confidence label, and publication readiness.
5. **Publish:** record reviewer identities, approval timestamps, methodology version, data cut-off date, last-verified date, and immutable assessment version.

A draft or preview score is internal only. It must never appear as a public Trust Score until all gates pass. If AhplaX cannot enforce distinct preparer and approver identities in the application, publication must remain disabled.

## 11. Freshness and reassessment

At minimum:
- Review time-sensitive security, deployment, governance, and tokenomics evidence at each assessment and before publication.
- Recheck material sources before every scheduled reassessment.
- Start a reassessment after a major exploit, material upgrade, governance change, tokenomics change, key personnel change, audit update, or credible contradictory evidence.
- Mark evidence expired or stale when it no longer describes the current implementation or cannot be revalidated.
- Display the assessment date and last-verified date publicly.

The Research Lead must define a review schedule for each project based on its change rate and risk profile. AhplaX records a reviewer-set `review_due_at` timestamp for every verified evidence source; no universal expiry duration is assumed. The reviewer documents the basis for the chosen date in the review note. Evidence is considered stale after that timestamp and cannot support a new indicator rating, review submission, or publication until re-verified. The public Research Library hides the published score if any of its linked evidence is overdue or freshness cannot be confirmed; a new assessment version is required to restore a current score. A stale assessment must be labelled stale and may be withdrawn from active ranking / comparison until reviewed.

## 12. Corrections, disputes, and versioning

Provide a public route for projects and readers to submit corrections with supporting sources. A submission is not automatically accepted. Record the claim, evidence, decision, reviewer, and date. Preserve prior published assessment versions and explain material changes; never silently overwrite historical scores.

Methodology changes require a new version number, change log, approval, and an explanation of whether historic assessments were recalculated. Do not compare scores across materially different methodology versions without a clear warning.

## 13. Public presentation requirements

Every public assessment must show:
- Overall score and the label **AhplaX Trust Score**.
- Methodology version and assessment / last-verified dates.
- Six dimension scores and weights.
- Evidence Coverage and Confidence label, separately.
- Links to material evidence and dimension rationales.
- Open material risks and their status.
- Known limitations, disputed claims, and correction route.
- The disclaimer in Section 14.

Do not show a score without its evidence context. Do not rank projects when their assessments are incomplete, stale, or based on materially different methodology versions.

## 14. Disclaimer

AhplaX provides independent educational research based on publicly available information reviewed at a stated time. The AhplaX Trust Score is an analytical opinion under this methodology, not a guarantee, certification, audit opinion, legal determination, or recommendation to buy, sell, or hold any asset. Crypto projects can change rapidly and may fail despite favourable evidence. Readers should review original sources and make their own decisions. AhplaX does not provide investment advice, trading execution, custody, or guaranteed returns.

## 15. Known limitations and v1.0 validation plan

This methodology is a structured starting standard, not a claim of statistical predictive validity. Equal weighting of indicators within a dimension and the dimension weights are policy choices, not empirically proven predictors of project outcomes.

Before describing v1.0 as validated:
1. Pilot it on a diverse sample of projects without publishing public ratings.
2. Have at least two reviewers independently score the same evidence set.
3. Measure disagreements, identify ambiguous indicators, and revise the rubric.
4. Test missing, conflicting, stale, and adversarial evidence cases.
5. Obtain Research Lead approval and publish a change log.
6. Confirm the admin application enforces complete evidence linkage, separate reviewers, approval gates, version history, and public display rules.

Until these steps and the technical controls are complete, label the methodology **Proposed v1.0 — pilot validation pending** and do not publish public overall Trust Scores.
