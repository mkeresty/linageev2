The web app’s name search and owner lists use the published **Linagee** subgraph with ID `CBvMy7ZVF77LGoyMPFwcgeN9sFfq97KAm25iVHccN2Dh`. Its Explorer page is under The Graph’s Arbitrum One network. Both data sources in the deployed manifest index **Ethereum Mainnet**. The subgraph ID follows published versions, and `_meta.deployment` identifies the exact version that served a query. The registrar and resolver repositories each contain historical Hosted Service links. Use Graph Explorer’s **Query** menu for the current gateway URL and your own key. [Graph Explorer](https://thegraph.com/explorer/subgraphs/CBvMy7ZVF77LGoyMPFwcgeN9sFfq97KAm25iVHccN2Dh?chain=arbitrum-one) · [Deployed manifest verified December 9, 2026](https://ipfs.thegraph.com/ipfs/QmNXTTSeFiso5wrbBVjEsXL7rmUrVR8W26ofajZooNxpAY) · [The Graph gateway guide](https://thegraph.com/docs/en/subgraphs/providers/graph-foundation/overview/)

## What gets indexed

| Data source | Start block | Events and indexed data |
| --- | --- | --- |
| Original registrar `0x5564886ca2c518d1964e5fcea4f423b41db9f561` | 51,807 | `Changed(bytes32)` signals a name update. The public mapping checks the transaction method and reads relevant fields from the registrar. |
| ERC-721 wrapper `0x2cc8342d7c8bff5a213eb2cde39de9a59b3461a7` | 15,663,114 | `Wrapped` links a token to its label, `Transfer` updates token ownership, and `Unwrapped` restores the registrar owner and clears wrapped ownership. |

The separate historical resolver subgraph listens for `NewPrimary` and `NewController` on its Ethereum Mainnet resolver. Its source records primary and controller events, including a controller history array that can grow as addresses are assigned. The web app reads current primary resolution, controllers, and text records directly from the resolver. Check the [contract reference](/docs/contracts) before using any index field to make a signing decision. [Registrar manifest](https://github.com/Linagee-Name-Registrar/lnr-subgraph/blob/main/subgraph.yaml) · [Registrar mapping](https://github.com/Linagee-Name-Registrar/lnr-subgraph/blob/main/src/mapping.ts) · [Resolver subgraph](https://github.com/Linagee-Name-Registrar/lnr-resolver-subgraph) · [Resolver mapping](https://github.com/Linagee-Name-Registrar/lnr-resolver-subgraph/blob/main/src/mapping.ts)

## Entities and ownership

| Entity | Key and fields |
| --- | --- |
| `Domain` | `id` is `id-` followed by the label bytes in hex. `domainBytecode` holds the label bytes and `domainUtf8` holds searchable text when available. `registerIndex`, `blockNumber`, `reserveDate`, `primary`, `subRegistrar`, and `content` are optional. `wrapped` tracks the index’s wrapping state. `owner` points to a `User`, and `wrappedDomainOwner` points to the wrapped token holder when applicable. |
| `WrappedDomain` | `id` is the ERC-721 token ID as a decimal string. `owner` points to a `User`. `domain` links back to the underlying `Domain` when present. |
| `User` | `id` is the Ethereum address as a string. `address` exposes it as bytes. The derived `tokens` and `wrappedTokens` lists follow the indexed ownership relationships. |
| `Stats` | The singleton at `id: "1"` exposes `totalRegisters` and `totalWraps` from the event mapping. |

For a wrapped name, the index can show the wrapper contract in `Domain.owner` and the wallet in `Domain.wrappedDomainOwner`. An unwrapped name can have the zero address in `wrappedDomainOwner`. Use `domainBytecode` for exact historical labels because the original registrar accepts raw bytes and some entries lack usable UTF-8 text. The schema’s `primary` field comes from the original registrar address mapping. The separate modern resolver supplies the primary address on the name details page. The public registrar mapping also writes `reserveDate` on certain transfers, so check the original transaction for an immutable registration date. [Public schema](https://github.com/Linagee-Name-Registrar/lnr-subgraph/blob/main/schema.graphql) · [Mapping implementation](https://github.com/Linagee-Name-Registrar/lnr-subgraph/blob/main/src/mapping.ts)

## Check index health and look up a label

Paste this query into the Explorer playground or POST it as the `query` in a JSON request to your configured gateway. It checks the serving index and looks up the bytes for `linagee.og`. The `.og` suffix is omitted from the on-chain label and the UTF-8 bytes are padded to 32 bytes.

```graphql
query LinageeExample {
  _meta {
    deployment
    block { number hash }
    hasIndexingErrors
  }
  domains(first: 1, where: {
    domainBytecode: "0x6c696e6167656500000000000000000000000000000000000000000000000000"
  }) {
    domainUtf8
    domainBytecode
    registerIndex
    wrapped
    owner { id }
    wrappedDomainOwner { id }
  }
}
```

Compare `_meta.block.number` with the current Ethereum Mainnet block or the block containing the transaction you are looking for. Check `hasIndexingErrors` and the top-level `errors` array. A gateway can return HTTP `200` even when GraphQL reports an error. For questions about the latest state or who can sign an action, confirm with the deployed contracts. [The Graph querying guide](https://thegraph.com/docs/en/subgraphs/querying/introduction/) · [Ethereum JSON-RPC](https://ethereum.org/developers/docs/apis/json-rpc/)

If `SUBGRAPH_URL` is already set in your server shell, run a quick health check with curl.

```sh
curl --silent --show-error --fail-with-body "$SUBGRAPH_URL" \
  -H 'Content-Type: application/json' \
  --data '{"query":"{ _meta { deployment block { number } hasIndexingErrors } }"}'
```

## Page through an owner’s names

The app checks both original and wrapped ownership. This query uses the same filter and `registerIndex` cursor as the site.

```graphql
query DomainsForOwner($owner: String!, $after: Int!) {
  domains(first: 18, orderBy: registerIndex, orderDirection: asc, where: {
    and: [
      { or: [
        { owner_contains_nocase: $owner }
        { wrappedDomainOwner_contains_nocase: $owner }
      ] }
      { registerIndex_gt: $after }
    ]
  }) {
    id
    registerIndex
    domainUtf8
    wrapped
    owner { id }
    wrappedDomainOwner { id }
  }
}
```

Supply a full Ethereum address for `owner` and start with `after: 0`. Use the last `registerIndex` as `after` on the next call. The site fetches 18 indexed rows per batch. A final short batch ends the scan, and a full batch can be followed by an empty one. Case-insensitive label search uses `domainUtf8_contains_nocase` in place of the ownership filter. When exporting a consistent snapshot across several requests, use a fixed indexed block with `block: { number: $at }` and an `orderBy: id` plus `id_gt` cursor. That export includes rows without a `registerIndex`. [Site queries](https://github.com/mkeresty/linageev2/blob/main/utils/Graph.js) · [The Graph query reference](https://thegraph.com/docs/en/subgraphs/querying/graphql-api/)

## Configure an app

Set the gateway URL as the server-only `SUBGRAPH_URL`. The gateway examples above work with an app using a different server or language as well. See the [web app API and deployment guide](/docs/app-and-data) for the web routes and local setup.
