# Top 20 Evidence Claim-Level Review — 24 December 2026

## Executive status

**Not complete — no evidence has been verified or approved.** This is a preliminary claim-scope and source-classification audit, not an independent evidence decision.

Live database baseline:
- 20 Top 20 project/asset records.
- 59 linked evidence-source records.
- 59 Pending; 0 Verified.
- 0 records have `checked_at`.
- 0 records have `reviewed_by`.
- All 20 project records remain Draft.
- The `evidence_sources` table stores source metadata and reviewer notes, but it does not contain a structured claim/assertion field or claim-to-source mapping. Project descriptions are unstructured narrative text. Consequently, the existing 59 rows cannot by themselves support a reproducible claim-by-claim verification ledger.

## Confirmed source-scope findings

### 1. Chainlink security URL is not an audit report

Record: `f287a6c7-2ce3-43cb-9c9b-cb378e02afbd`

URL: https://chain.link/security

The page describes Chainlink's security programme, ongoing audit practices and vulnerability-reporting channels (HackerOne and Immunefi). It does not itself provide a specific third-party audit report, audited component/version, audit date, findings or remediation. The current `audit_report` classification is too strong. Reclassify as a security-program / disclosure reference (`other`) and separately add individual reports with exact scope. Source page checked 2026-12-24.

### 2. Polygon security reports URL is a register, not one report

Record: `d6f60a79-a6e6-4e8d-bb1a-7b3e1e214ea5`

URL: https://docs.polygon.technology/tools/security/reports

The official page is an index of public audits, penetration tests and certifications. It lists separate scopes including Bor/Heimdall, bridge and staking contracts, POL, sPOL, Agglayer and CDK. The index is useful for discovery but is not a single audit report and must not be used to imply that every Polygon product was audited. Add individual report records with auditor, date, component, version, findings and remediation. Current `audit_report` classification should be changed to registry/reference (`other`).

### 3. Cosmos security audits URL is a component/version register

Record: `389fb4aa-864a-41a6-ace3-ec57aa174c66`

URL: https://docs.cosmos.network/sdk/latest/security/audits

The current page identifies itself as a security-audit directory for Cosmos Stack components, auto-generated from a repository and last synced 2 October 2026. It lists separate audit entries for Cosmos EVM, Cosmos Hub (Gaia), Interchain Security, Ledger and Cosmos SDK. It does not establish that every Cosmos-based chain or every deployed SDK version is covered. Keep it as an audit-register/discovery source, not as one audit report. Each underlying report needs its own record and deployment/version match.

### 4. Polkadot Security Hub URL is ecosystem-wide

Record: `ae39c6a1-e8f4-4512-86a9-efaf45ab5b27`

URL: https://security.parity.io/audits

The page says it lists audits completed by security firms on different projects in the Polkadot ecosystem. It is not proof that each listed project is the Polkadot Relay Chain or DOT. The current `audit_report` classification is too broad; treat it as an ecosystem audit register (`other`) and create separate source rows for reports that demonstrably concern the Relay Chain or Polkadot SDK.

### 5. Figure HELOC needs asset-class identity verification

Records:
- `835bb469-95b9-4c0c-8c84-f3c260b314c8`
- `20262383-9493-40f5-85a3-9c1c9909e132`

The issuer's 10 December 2026 release describes a $261 million HELOC securitization and on-chain AAA-rated bonds. This supports the existence of an issuer transaction; it does not establish that `FIGR_HELOC` is a fungible, publicly traded native cryptocurrency. Before including it in a “Top 20 Crypto Coin” set, AhplaX must identify the exact instrument, issuer, token contract/network, holder rights, transfer restrictions and whether the ranked item is company equity, a loan interest, a tokenized bond or another security. Until then, classify it as an unresolved tokenized real-world-asset/security instrument, not an ordinary coin.

### 6. Litecoin evidence gap remains explicit

Records:
- `69c96748-edb2-4e55-921f-be20bd15bb41`
- `487d08da-1850-4bf5-a158-052d509d2d1b`

The GitHub Security page is a security policy page, not an independent protocol audit. The releases page can help trace version-specific fixes and CVEs, but it is not an audit report. No full-protocol independent audit report has been established by this pass. Absence of a published advisory is not evidence that no vulnerabilities exist.

### 7. Avalanche duplicate/overlap needs reconciliation

Records:
- `44a387f7-9f13-4189-b3df-0be7acd4b296`
- `c5ce6e8c-24fb-46b7-8374-350406d7ebad`

Both point to Primary Network documentation under different legacy/current documentation hostnames. They appear overlapping and should be checked for redirect/canonical equivalence before both are counted as separate evidence. Do not delete either record until a reviewer confirms the canonical destination and preserves the audit trail.

## Profile claims requiring stronger claim-to-source mapping

These are not declared false; they are not independently substantiated by the current source rows alone:

- **Bitcoin:** current hashrate/pool share, node/client diversity and fee-market security budget require dated network data; the 2008 white paper is design context, not a contemporary audit.
- **Ethereum:** client diversity, validator/staking concentration, MEV and rollup-specific trust assumptions need dated data and scoped sources.
- **BNB Chain:** BNB Smart Chain, opBNB and Greenfield are separate components; evidence for one must not be treated as assurance for all three.
- **Tether / USDC:** reserve reports/attestations, issuer terms, redemption eligibility, freeze powers and chain-specific contracts must be separated. A reserve attestation is not a smart-contract audit.
- **XRP Ledger / Stellar:** validator/quorum assumptions and ledger-state distribution require current on-ledger evidence; general protocol docs do not quantify concentration.
- **Solana:** staking documentation is not an independent runtime/program audit; current validator/client distribution and incident history need dated sources.
- **Dogecoin:** mining explainer/FAQ pages are not current hashrate or pool-concentration datasets.
- **Ethena USDe:** issuer risk documentation explains the design and disclosed risks; it does not independently prove hedge effectiveness, counterparty exposure or collateral sufficiency.
- **DAI / USDS:** Sky is the current ecosystem context; legacy DAI and USDS migration/conversion paths, modules and collateral exposures need exact contract- and date-specific evidence.
- **Polkadot / Polygon / Cosmos / Avalanche:** audits and security claims must be mapped to the exact component, release, deployment and date; ecosystem indexes are not universal assurance.
- **Chainlink:** CCIP, Data Feeds, staking and other services have different trust assumptions; an overview/security policy cannot prove every integration secure.
- **TRON / LEO:** issuer/network disclosures need current on-chain and contract evidence; issuer statements alone do not independently validate supply, governance or control claims.
- **Figure HELOC:** instrument identity, legal documents and collateral pool are mandatory before treating it as a crypto-coin profile.

## Database correction attempt and guardrail

An attempted metadata correction for the four security-index records was rejected by the database trigger:
`Security evidence review updates must end in verified or rejected status.`

No trigger was bypassed. No evidence status, reviewer identity, checked date or approval field was fabricated. The trigger currently prevents correcting classification/scope metadata on records requiring independent review while they remain Pending. This should be fixed through a reviewed migration that allows non-decision metadata corrections while preserving immutable review decisions and independent-approval requirements.

## Required next steps

1. Add structured claim records (claim text, project, source, exact supporting passage/location, source date, applicable network/component/version, limitations, reviewer decision).
2. Split audit indexes into individual underlying audit-report records.
3. Resolve the Figure HELOC asset-class mismatch and Avalanche duplicate-source question.
4. Add dated primary data for network concentration, supply, issuance, reserves and governance metrics where the profiles make those claims.
5. Allow safe Pending-record metadata corrections without permitting status/approval spoofing.
6. Have a separate qualified reviewer inspect every claim and source, record `checked_at`, `reviewed_by`, review scope, findings and remediation state, and decide Verified/Rejected.
7. Keep all 20 projects Draft and all public Trust Scores hidden until independent review and publication gates pass.

## Decision

**59/59 sources remain Pending. 0/59 are claim-level verified.** This is deliberate: the available database records do not contain claim-to-source mappings, and independent reviewer identity is absent. This report records verified source-scope observations and the exact corrections required; it does not certify the underlying protocols or approve evidence.
