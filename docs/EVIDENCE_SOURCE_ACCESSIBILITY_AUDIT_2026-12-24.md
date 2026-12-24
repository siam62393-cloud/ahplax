# Evidence Source Accessibility Audit — 2026-12-24

**Scope:** 27 evidence-source URLs currently attached to the 10 newer AhplaX project records (Arbitrum, Avalanche, Cardano, Chainlink, Cosmos, Litecoin, Optimism, Polkadot, Polygon, and Uniswap).

**Audit type:** URL reachability, redirect, publisher/domain appearance, and basic page-purpose inspection using public web retrieval.

**Important limitation:** This is a source-accessibility audit, not an independent verification of the claims contained in the sources. No evidence record was promoted to `verified`, no indicator was rated, and no Trust Score was calculated. All 27 records remain pending human review.

## Results summary

- 27 URLs inspected.
- 26 pages returned readable page content or a readable redirect destination.
- 1 URL (Litecoin.org) returned no readable text in the retrieval snapshot; this is inconclusive, not proof that the page is unavailable.
- 4 URL entries redirected to a canonical destination (two Polkadot pages, Polygon's Bor repository, and Uniswap's documentation portal).
- Avalanche has two URLs resolving to the same Primary Network documentation page; treat them as a likely duplicate source.
- All records remain pending.

## Per-project review

| Project | Source | Result | Reviewer follow-up |
|---|---|---|---|
| Arbitrum | https://docs.arbitrum.io/get-started/arbitrum-introduction | Readable official documentation page | Confirm claims against the relevant technical sections; this is introductory documentation, not an audit. |
| Arbitrum | https://github.com/OffchainLabs/nitro | Readable GitHub repository page | Confirm repository ownership, active branches/releases, and connection to deployed Nitro components. |
| Avalanche | https://build.avax.network/docs/primary-network | Readable Primary Network documentation | Check the specific architecture and consensus claims used in the profile. |
| Avalanche | https://docs.avax.network/docs/primary-network | Resolves to the same Primary Network documentation | Likely duplicate of the build.avax.network entry; retain one canonical record or document why both are needed. |
| Avalanche | https://docs.avax.network/docs/primary-network/avax-token | Readable AVAX token documentation | Confirm supply, issuance, fees, staking, and burn statements against current official disclosures. |
| Cardano | https://docs.cardano.org/about-cardano/explore-more/cardano-architecture | Readable architecture documentation | Use for architecture claims only; not evidence of independent security assurance. |
| Cardano | https://cardano.org/what-is-cardano/ | Readable official project overview | Treat as a project-authored statement; corroborate material claims independently. |
| Cardano | https://docs.cardano.org/about-cardano/introduction | Readable introduction page | Check overlap with the architecture page and use only for claims it directly supports. |
| Chainlink | https://docs.chain.link/ccip | Readable CCIP documentation | Supports product/protocol description; does not independently establish security outcomes. |
| Chainlink | https://docs.chain.link/getting-started/conceptual-overview | Readable smart-contract/oracle overview | Confirm it supports the exact oracle architecture statements in the profile. |
| Chainlink | https://docs.chain.link/resources/link-token-contracts | Readable LINK token-contract documentation | Check network-specific contract addresses and token utility claims; avoid treating a contract list as a complete tokenomics disclosure. |
| Cosmos | https://docs.cosmos.network/ | Readable developer documentation portal | Identify the exact SDK/IBC/CometBFT pages needed for each profile claim; portal homepage alone is broad. |
| Cosmos | https://github.com/cosmos/cosmos-sdk | Readable GitHub repository page | Verify repository ownership, release history, maintainers, and relevance to the specific chain being assessed. |
| Litecoin | https://litecoin.org/ | No readable text returned by the retrieval snapshot | Recheck manually in a browser and replace with a directly readable canonical page if necessary. Do not mark unavailable based on this result alone. |
| Litecoin | https://litecoin.com/what-is-litecoin | Readable project explainer | Project-authored overview; corroborate consensus, issuance, and protocol claims with primary technical sources. |
| Litecoin | https://github.com/litecoin-project/litecoin | Readable GitHub repository page | Check repository activity, release history, maintainers, and deployed-client relevance. |
| Optimism | https://docs.optimism.io/op-stack/introduction/op-stack | Readable OP Stack introduction | Use for architecture claims; distinguish OP Stack from OP token governance/economics. |
| Optimism | https://specs.optimism.io/fault-proof/index.html | Readable fault-proof specification | Specification is not proof of deployment or operational effectiveness; verify implementation and current deployment separately. |
| Polkadot | https://polkadot.com/get-started/dot-token/ | Redirects to https://developers.polkadot.com/wiki/learn/learn-DOT/ | Update the stored source URL to the canonical destination after reviewer confirmation. |
| Polkadot | https://github.com/paritytech/polkadot-sdk | Readable GitHub repository page | Confirm which SDK components are relevant to the assessed network and inspect release/maintenance evidence. |
| Polkadot | https://polkadot.com/get-started/ | Redirects to https://developers.polkadot.com/wiki/general/getting-started/ | Update the stored source URL to the canonical destination after reviewer confirmation. |
| Polygon | https://github.com/maticnetwork/bor | Redirects to https://github.com/0xPolygon/bor | Update the stored source URL to the canonical repository after reviewer confirmation. |
| Polygon | https://docs.polygon.technology/pos/overview | Readable Polygon Chain overview | Confirm the page describes the specific Polygon PoS architecture relevant to the project profile. |
| Polygon | https://docs.polygon.technology/pos/architecture/overview | Readable architecture overview | Check overlap with the Polygon Chain overview and map claims to exact sections. |
| Uniswap | https://docs.uniswap.org/ | Redirects to https://developers.uniswap.org/docs | Update the stored source URL to the canonical documentation destination after reviewer confirmation. |
| Uniswap | https://developers.uniswap.org/docs/protocols/overview | Readable protocols overview | Distinguish protocol architecture from UNI token governance and economic rights. |
| Uniswap | https://github.com/Uniswap/v4-core | Readable GitHub repository page | This repository is specifically v4 core; do not generalize it to all Uniswap versions or deployments. |

## Required next checks before evidence verification

1. A reviewer opens each canonical page and confirms publisher identity and the exact claim(s) it supports.
2. Record the relevant page section, report page, contract address, commit/release, or other precise locator in the reviewer note.
3. For security indicators, obtain the actual audit/review report, scope, date, assessed code version, findings, remediation, and retest evidence. Product documentation and GitHub repositories are not substitutes for audit reports.
4. For tokenomics indicators, obtain current primary token supply, allocation, vesting/unlock, treasury, and distribution disclosures. Do not infer these from generic overview pages.
5. For team verification, seek attributable role and responsibility disclosures without collecting private personal information.
6. For development activity, assess repository history and releases over a stated time window; do not use raw commit counts as a quality score.
7. Only an authorized reviewer should change a pending source to verified, add a reviewer note, and set a future review deadline. The preparer must not approve their own work.

## Publication gate

The ten project records remain drafts. The Trust Score methodology requires all 30 indicators to have current, same-project, verified evidence and independent review before an overall score can be previewed or published. A URL that loads is not, by itself, a verified evidence record.
