The Linagee web app runs on Next.js and connects to the Linagee contracts on Ethereum Mainnet. It combines live contract reads, indexed search, and wallet transactions. Each source answers a different question.

## Data sources

| Task | Source | Wallet required |
| --- | --- | --- |
| Check availability or current ownership | Registrar and wrapper contracts through public Ethereum RPC | No |
| Read forward or reverse resolution, controller, or text records | Resolver contract through public Ethereum RPC | No |
| Search names or list the names owned by an address | The Graph subgraph | No |
| List the NFTs held by an address | OpenSea or Blockscout | No |
| Register, transfer, wrap, unwrap, or edit resolver state | Ethereum Mainnet transaction signed by the connected account | Yes |

The read provider uses PublicNode and dRPC with a fallback, so the web app can read contract state without a wallet or an RPC API key. The signing path uses the selected wallet only when its account matches the active address and its chain is Ethereum Mainnet (chain ID `1`). Names and NFTs from indexes can lag an on-chain transaction. Use the live owner shown on the name detail page to verify a transfer. [Read and signing providers](https://github.com/mkeresty/linageev2/blob/main/context/ethersProvider.js) · [Ethereum JSON-RPC](https://ethereum.org/developers/docs/apis/json-rpc/)

Read the [Linagee subgraph guide](/docs/subgraph) for the deployed manifest, entities, indexing health checks, and live query examples.

## Server routes

The website’s API routes read JSON. Both return `400` for invalid input and `502` when a required upstream request fails. Error responses use `{ "error": { "message": "…" } }`. Treat these as the web app’s routes and use the [JavaScript package](/docs/javascript) for contract integration.

### Name search with `POST /api/graph`

```json
{ "field": "domainUtf8", "value": "linagee", "offset": 0 }
```

Use `field: "domainUtf8"` for case-insensitive name search or `field: "owner"` with an Ethereum address to search for owned names. The owner query checks original ownership and wrapped ownership. `offset` defaults to zero and is an exclusive lower bound on `registerIndex`. Use the returned `nextOffset` for the next page. To surface an exact match above the other results, pass the label’s 32-byte hex value as `bytes` on the first request. Send the same value on continuations to avoid displaying the exact match again.

The route returns `{ results, nextOffset }`. A `null` continuation marks the end. Results include the label’s decoded text and original 32-byte key, the indexed owner fields, wrapper state, and registration index. A pinned exact match has `exact: true`. [Route source](https://github.com/mkeresty/linageev2/blob/main/app/api/graph/route.js) · [Subgraph queries](https://github.com/mkeresty/linageev2/blob/main/utils/Graph.js)

### NFT lookup with `POST /api/nfts`

```json
{ "field": "owner", "value": "0xd8da6bf26964af9d7eed9e03e53415d37aa96045" }
```

Replace the example with the account to look up. The response is `{ results: { nfts, nextPage } }`. Supply `nextPage` unchanged as `cursor` on the next request. A `null` cursor marks the end. When OpenSea is configured, it handles the first page. The public Blockscout endpoint handles an initial lookup if OpenSea is disabled or fails. Each continuation belongs to its original provider. If an OpenSea continuation fails, start again without a cursor so the app can choose the provider for the next lookup. NFT metadata and media are supplied by third parties and can be incomplete. [Route source](https://github.com/mkeresty/linageev2/blob/main/app/api/nfts/route.js) · [OpenSea API](https://docs.opensea.io/reference/get_nfts_by_account) · [Blockscout API](https://docs.blockscout.com/devs/blockscout-api)

## Local setup and deployment

Use Node.js `22.x`, as pinned in the repository. After cloning `mkeresty/linageev2`, configure the applicable values in `.env.local` and then install and run the app.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_WALLETCONNECT_ID` | Public WalletConnect project ID. The app requires it at startup and build time. |
| `SUBGRAPH_URL` | Server-only GraphQL endpoint for the Linagee subgraph. Required for name search and indexed owned-name lists. Treat the URL as a secret if it embeds a key. |
| `OPENSEA_SERVER_URL` | Optional API base such as `https://api.opensea.io/api/v2`. Configure it with `OPENSEA_API_KEY` to enable OpenSea. |
| `OPENSEA_API_KEY` | Optional server-only credential for OpenSea. Keep it out of browser configuration and source control. |
| `BLOCKSCOUT_NFT_API_URL` | Optional override for the fallback API. Defaults to `https://eth.blockscout.com/api/v2`. |
| `NEXT_PUBLIC_DISABLE_WALLETCONNECT` | Set to `1` to disable the WalletConnect connector, as the browser tests do. The app still requires a project ID. |

To set up `SUBGRAPH_URL`, open the [Linagee subgraph in Graph Explorer](https://thegraph.com/explorer/subgraphs/CBvMy7ZVF77LGoyMPFwcgeN9sFfq97KAm25iVHccN2Dh?chain=arbitrum-one) and use **Query** to get its gateway URL with your own API key. The `arbitrum-one` Explorer parameter refers to The Graph's network deployment. The name records being indexed are on Ethereum Mainnet. Check that your gateway query can read `domains` and that `_meta` reports a current block without indexing errors. Earlier Hosted Service endpoints in the [index source](https://github.com/Linagee-Name-Registrar/lnr-subgraph) are historical references. [Graph gateway setup](https://thegraph.com/docs/en/subgraphs/querying/introduction/)

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. Run `npm run build` to verify the production build and `npm start` to serve it locally. Deploy the repository root on Vercel, set the variables for each environment, and keep the Node.js engine on `22.x` so the build uses the tested runtime. [Repository setup](https://github.com/mkeresty/linageev2#verification) · [Vercel Node.js runtime configuration](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)

## Test the app and contracts

```sh
npx playwright install chromium
npm run test:unit
npm test
npm run test:chain
npm run test:wallet
npm run test:coverage
```

Install Anvil and add it to `PATH` for the chain and wallet suites. The unit and standard browser tests use fixtures. The chain and browser-wallet suites fork mainnet and use funded local accounts for writes. They exercise registration, both forms of transfer, wrapping, resolver permissions, and post-transfer behavior. `MAINNET_FORK_RPC_URL` can override the fork RPC and `MAINNET_FORK_BLOCK` can pin the block. The full `test:coverage` command runs the test suites, writes `coverage/index.html`, and enforces 100% coverage of first-party lines, branches, functions, and statements. [Test harness](https://github.com/mkeresty/linageev2/tree/main/tests) · [Anvil](https://getfoundry.sh/anvil/overview/)
