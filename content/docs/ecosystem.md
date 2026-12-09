## Start with the registrar

The [current registrar app](/) lets visitors search, register, and manage names. The [v2 source](https://github.com/mkeresty/linageev2) and [original site source](https://github.com/mkeresty/linagee_registrar) are hosted under Mason Keresty’s GitHub account. The repositories below live in the separate [Linagee Name Registrar organization](https://github.com/Linagee-Name-Registrar).

This inventory covers its 22 public repositories as of December 9, 2026. A repository describes available source code. Hosted services and experiments need their own availability checks. [GitHub repository inventory](https://github.com/orgs/Linagee-Name-Registrar/repositories)

## Contracts, data, and documentation

| Repository | What it covers |
| --- | --- |
| [lnr_resolver_hardhat](https://github.com/Linagee-Name-Registrar/lnr_resolver_hardhat) | Solidity source and Hardhat tooling for the modern resolver. See [contract addresses and permissions](/docs/contracts). |
| [lnr-subgraph](https://github.com/Linagee-Name-Registrar/lnr-subgraph) | Indexing code for registrar and wrapper activity. Find the current deployment in the [subgraph guide](/docs/subgraph). |
| [lnr-resolver-subgraph](https://github.com/Linagee-Name-Registrar/lnr-resolver-subgraph) | Separate index of resolver primary names and controllers. Its README lists a historical Hosted Service endpoint. |
| [metadataprovider](https://github.com/Linagee-Name-Registrar/metadataprovider) | Standalone metadata service source. The current app’s wallet NFT gallery uses its own [data path](/docs/app-and-data). |
| [lnr-docs](https://github.com/Linagee-Name-Registrar/lnr-docs) | Earlier Docusaurus docs with useful deployment and package references. Several walkthrough pages are placeholders. |
| [Brand-Kit](https://github.com/Linagee-Name-Registrar/Brand-Kit) | Logos, illustrations, and typography guidance. Consult the repository for usage notes. |

## Developer libraries and integrations

| Repository | What it covers |
| --- | --- |
| [lnr-ethers](https://github.com/Linagee-Name-Registrar/lnr-ethers) | JavaScript library for the registrar, wrapper, and resolver. |
| [lnr-ethers-react](https://github.com/Linagee-Name-Registrar/lnr-ethers-react) | React hooks and utilities published as `@linagee/lnr-ethers-react`. |
| [lnr-viem](https://github.com/Linagee-Name-Registrar/lnr-viem) | Prototype based on viem with `getLnrAddress` and `getLnrName` actions in source. |
| [LinageePackage](https://github.com/Linagee-Name-Registrar/LinageePackage) | Earlier Web3.js-based package with examples for original registrar and wrapper calls. |
| [ethers.js](https://github.com/Linagee-Name-Registrar/ethers.js) | Organization fork of the upstream Ethereum library, preserved as integration history. |
| [rainbowkit_linagee](https://github.com/Linagee-Name-Registrar/rainbowkit_linagee) | Organization fork of RainbowKit from an earlier wallet connection integration. |

Use the [JavaScript guide](/docs/javascript) for installation and imports verified against published packages.

## EtherWeb, proposal drafts, and profiles

| Repository | What it covers |
| --- | --- |
| [lnr-web-template](https://github.com/Linagee-Name-Registrar/lnr-web-template) | Starter template for publishing an on-chain site with the LNR Web tooling. |
| [lnr-web-portal](https://github.com/Linagee-Name-Registrar/lnr-web-portal) | Earlier LNR Web browser portal with bundled client libraries. |
| [w3og](https://github.com/Linagee-Name-Registrar/w3og) | Experimental `.og` portal for ERC-4804-style web3 URLs. |
| [ERC](https://github.com/Linagee-Name-Registrar/ERC) | Linagee’s draft proposal and broader notes on on-chain naming and content delivery. |
| [ERCs](https://github.com/Linagee-Name-Registrar/ERCs) | Organization fork of Ethereum’s standards repository. See the upstream [Ethereum standards index](https://eips.ethereum.org/erc) for publication status. |
| [profile](https://github.com/Linagee-Name-Registrar/profile) | Standalone Next.js profile experiment, separate from the v2 registrar’s profile screens. |

The [EtherWeb guide](/docs/etherweb) explains the difference between the Linagee prototype, ERC-4804, and conventional web hosting.

## Messaging experiments

| Repository | What it covers |
| --- | --- |
| [linagee_chat_extension](https://github.com/Linagee-Name-Registrar/linagee_chat_extension) | Browser extension prototype. |
| [linagee_chat_backend](https://github.com/Linagee-Name-Registrar/linagee_chat_backend) | Next.js and Moralis wallet authentication code for chat. |
| [linagee_chat_relay](https://github.com/Linagee-Name-Registrar/linagee_chat_relay) | Separate message relay prototype. |
| [openseachat](https://github.com/Linagee-Name-Registrar/openseachat) | Earlier prototype for messaging about marketplace items. |

The project overview described chat work as on hold and mobile as a future direction. The GitHub sources document the experiments. Current release and hosting status are unverified.

## Community resources

- [Slice Analytics on Dune](https://dune.com/sliceanalytics/lnr-og) publishes an independent dashboard about Linagee activity. Its queries and filters determine what the dashboard counts.
- [TradeLNR](https://www.derpnation.xyz/tradeenr) is a third-party unwrapped-name trading interface. Its page describes the project’s own contract and audit status.
- The project overview also mentions `linagee.tools`, `linagee.app`, and the `@LinageeSalesBot` social account. These are historical references with current availability unverified.
