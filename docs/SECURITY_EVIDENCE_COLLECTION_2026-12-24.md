# Security Audit & Vulnerability Evidence Collection — 2026-12-24

**Scope:** Ten AhplaX project records: Arbitrum, Avalanche, Cardano, Chainlink, Cosmos, Litecoin, Optimism, Polkadot, Polygon and Uniswap.

**Database result:** 24 security-related evidence records have been added to Supabase for these projects. All 24 are **pending reviewer verification**. No record was marked verified, no indicator rating was assigned, and no Trust Score was produced.

## Evidence register summary

| Project | Audit / assessment records | Vulnerability / disclosure records | Key evidence gap |
|---|---:|---:|---|
| Arbitrum | 2 | 1 | Nitro 2022 report has historical scope; off-chain components were out of scope. Current code/version mapping is required. |
| Avalanche | 1 | 1 | Audit repository covers multiple components; do not infer every audit covers Primary Network consensus. |
| Cardano | 2 | 1 | R9B announcement/archive is historical (2020); current protocol-wide independent audit coverage was not established. |
| Chainlink | 1 | 1 | Security page and program policy are not substitutes for component-specific third-party audit reports. |
| Cosmos | 1 | 1 | Cosmos Stack reports/advisories must be mapped to the exact SDK and chain versions. |
| Litecoin | 0 | 2 | No official full-protocol third-party audit report was located in this search. Release security fixes are not an audit. |
| Optimism | 1 | 1 | Match each OP Stack report to the deployed commit/version and review remediation status. |
| Polkadot | 2 | 1 | Some ecosystem audit entries concern parachains or other projects, not Relay Chain. |
| Polygon | 1 | 1 | The official register contains reports for different components (Bor/Heimdall, bridge/staking, POL); scope must be separated. |
| Uniswap | 1 | 1 | OpenZeppelin report is for v4-core at commit d5d4957; it does not cover every Uniswap version or deployment. |

## Sources added

### Arbitrum
- Audit index: https://developer.arbitrum.io/audit-reports
- ConsenSys Diligence Nitro smart-contract report: https://docs.arbitrum.io/audit-reports/2024_06_24_consensys_diligence_security_audit_nitro_contracts.pdf
- Official disclosure program: https://immunefi.com/bug-bounty/arbitrum/information/

The ConsenSys report states that off-chain Rust/Go components were outside its audit scope. Do not present it as a full audit of all Arbitrum components.

### Avalanche
- Official audit repository: https://github.com/ava-labs/audits
- Official incident post-mortem: https://build.avax.network/blog/delegatecall-incident

The post-mortem describes a P1-critical issue discovered during an audit and says it was resolved in Granite v1.14.0 on 2025-11-19. Review the original post-mortem and independently verify the applicable release and deployment.

### Cardano
- Official third-party audit archive: https://github.com/input-output-hk/external_audits
- R9B audit announcement: https://forum.cardano.org/t/cardano-independently-verifying-our-code/32328
- Core vulnerability disclosure policy: https://committees.docs.intersectmbo.org/intersect-technical-steering-committee/about/security-council/security-markdown

The R9B announcement dates to 2020. Its existence does not establish that current Cardano code or every subsystem has been audited.

### Chainlink
- Official security page: https://chain.link/security
- Official vulnerability disclosure program: https://immunefi.com/bug-bounty/chainlink/information/

The general security page describes the security program but is not an individual audit report. Obtain the exact report and component scope before rating audit coverage.

### Cosmos
- Official audit register: https://docs.cosmos.network/sdk/latest/security/audits
- Cosmos SDK public advisories: https://github.com/cosmos/cosmos-sdk/security/advisories

Advisories are component/version-specific. Do not attribute every Cosmos SDK advisory to every Cosmos-based chain.

### Litecoin
- Official release history: https://github.com/litecoin-project/litecoin/releases
- Official security policy/advisories page: https://github.com/litecoin-project/litecoin/security

The release history includes security-related fixes and CVE references. The security page showed no published advisories at lookup time. Neither fact proves the absence of vulnerabilities. No official full-protocol third-party audit report was found in this collection pass; this remains an evidence gap.

### Optimism
- Official OP Stack audit register: https://docs.optimism.io/op-stack/security/audit-reports
- Official security policy and bug bounty page: https://docs.optimism.io/op-stack/security/bug-bounty

Each report must be mapped to the relevant OP Stack component, code commit, deployment and remediation status.

### Polkadot
- Atredis Partners platform security assessment: https://assets.polkadot.network/security-audits/Atredis_Partners-Web3-Polkadot-PlatformSecurityAssessment.pdf
- Polkadot Security Hub audit register: https://security.parity.io/audits
- Polkadot Security Hub vulnerability disclosures: https://security.parity.io/disclosures

The audit hub includes ecosystem projects. An audit of a parachain or application must not be represented as an audit of the Polkadot Relay Chain or DOT token.

### Polygon
- Official audit/assessment register: https://docs.polygon.technology/tools/security/reports
- Official vulnerability disclosure program: https://immunefi.com/bug-bounty/polygon/information/

The official register separates Bor/Heimdall, bridge/staking contracts and POL token assessments. Keep these scopes distinct.

### Uniswap
- OpenZeppelin Uniswap v4 Core audit: https://www.openzeppelin.com/news/uniswap-v4-core-audit
- v4-core security policy/advisories: https://github.com/Uniswap/v4-core/security

The OpenZeppelin report is scoped to v4-core at commit d5d4957 and lists findings with differing resolution states. It must not be generalized to v2, v3, periphery contracts or every deployment.

## Reviewer requirements

1. Open the source and confirm the publisher, auditor, report date, scope, code commit/version, and affected deployment.
2. Record findings by severity only as stated in the original report; do not infer severity.
3. Verify each remediation against a patch, release, retest, or explicit auditor confirmation. A project statement alone should be distinguished from independent confirmation.
4. Treat bug-bounty program pages and vulnerability disclosure policies as process evidence, not proof of security or a list of confirmed findings.
5. Do not publish exploit instructions or operational details. For public research, summarize the issue, affected component/version, impact category, remediation status and source.
6. Keep missing, unavailable, private, or not-yet-disclosed evidence as an evidence gap; never infer “no vulnerabilities.”
7. An authorized independent reviewer must approve evidence records and set a future review deadline before they can support an indicator score.

## Status

- 24 records added to Supabase.
- 24 pending reviewer verification.
- 0 verified security records from this collection pass.
- All ten project profiles remain drafts.
- No public Trust Score was calculated or published.
