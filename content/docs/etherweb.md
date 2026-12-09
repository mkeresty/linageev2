EtherWeb is an **experimental** way to use `.og` names for websites and other public content on Ethereum. Think of the name as a pointer. A reader follows the pointer to retrieve HTML, CSS, JavaScript, or another asset. The pointer and its target are separate from the wallet address that the same name might resolve to for payments.

Linagee has explored two delivery paths. Choose the one your content and reader both understand.

| Address format | What it looks up | Where it works |
| --- | --- | --- |
| `https://web.linagee.vision/og/etherweb.og` | The historical HTTPS viewer loads the `.og` route in its own application. | A normal browser can open the viewer. Rendering the routed content depends on the viewer and its Ethereum access. |
| `derp://<transaction-hash>/<asset-hash>` | A historical Linagee Web asset held in Ethereum transaction calldata. | A Linagee Web reader or loader that implements the Decentralized Ethereum Routing Protocol. |
| `web3://<name-or-contract>:<chain-id>/<path>` | An ERC-4804 URL translated into a read-only EVM call. The chain ID can be omitted where the client has an appropriate default. | An ERC-4804 client or gateway. A `.og` host also requires client support for Linagee resolution. |

The public HTTPS viewer served its application shell for [etherweb.og](https://web.linagee.vision/og/etherweb.og) and [lnrforever.og](https://web.linagee.vision/og/lnrforever.og) when checked. Both routes pointed to HTML whose bytes and hashes were verified directly on Ethereum mainnet. The old portal's full publishing and browser-rendering flows remain experimental. A `.og` name on its own requires a compatible reader to open the on-chain site.

## Read a historical Linagee Web asset

The historical loader asks the Linagee Web contract at [`0xfeae5e7264A193B56A1d351052C0515eabe6a455`](https://etherscan.io/address/0xfeae5e7264A193B56A1d351052C0515eabe6a455) for the route with `getWebsite(bytes32)`. Its `pageTxHash` locates an asset-upload transaction. Its `pageHash` is the Keccak-256 hash of the uncompressed bytes.

The loader decodes `uploadAsset` arguments from the transaction input, follows a linked chunk when present, and inflates the compressed data. The template calls this gzip, and the loader source uses `pako.deflate` and `pako.inflate`. After decompression it recomputes the content hash. A matching hash establishes the integrity of the bytes. Evaluate code dependencies separately before choosing to run content.

This wallet-free example verifies a live route without rendering or executing the downloaded page. Install the packages listed in the [JavaScript guide](/docs/javascript), save this as `verify-etherweb.cjs` and run `node verify-etherweb.cjs`. Pass `lnrforever.og` as an argument to check the other example.

```js
const { inflateSync } = require('node:zlib')
const { ethers } = require('ethers')
const { LNR } = require('@linagee/lnr-ethers')

const address = '0xfeae5e7264A193B56A1d351052C0515eabe6a455'
const rpc = process.env.MAINNET_RPC_URL || 'https://ethereum-rpc.publicnode.com'
const provider = new ethers.providers.StaticJsonRpcProvider(rpc, 1)
const lnr = new LNR(ethers, provider)
const routes = new ethers.Contract(address, [
  'function getWebsite(bytes32) view returns (tuple(bytes32 pageHash, bytes32 pageTxHash))',
  'function uploadAsset(bytes32 assetHash, bytes32 nextChunk, string assetName, string assetHeaders, string assetDescription, bytes assetData)',
], provider)

async function main() {
  const name = process.argv[2] || 'etherweb.og'
  const { pageHash, pageTxHash } = await routes.getWebsite(lnr.domainToBytes32(name))
  if (pageTxHash === ethers.constants.HashZero) throw new Error('No route for ' + name)

  async function readChunk(hash) {
    const transaction = await provider.getTransaction(hash)
    if (transaction?.to?.toLowerCase() !== address.toLowerCase()) {
      throw new Error('Asset transaction unavailable')
    }
    const { name, args } = routes.interface.parseTransaction({ data: transaction.data })
    if (name !== 'uploadAsset' || args.assetHash !== pageHash) {
      throw new Error('Asset metadata does not match the route')
    }
    return args
  }

  const first = await readChunk(pageTxHash)
  const chunks = [first.assetData]
  if (first.nextChunk !== ethers.constants.HashZero) {
    const second = await readChunk(first.nextChunk)
    if (second.nextChunk !== ethers.constants.HashZero) {
      throw new Error('This example handles the original loader’s two-chunk format')
    }
    chunks.push(second.assetData)
  }

  const content = inflateSync(ethers.utils.concat(chunks), { maxOutputLength: 8 * 1024 * 1024 })
  if (ethers.utils.keccak256(content) !== pageHash) throw new Error('Content hash mismatch')

  console.log({ name, pageTxHash, pageHash, bytes: content.length })
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
```

[Linagee Web loader and contract ABI](https://github.com/DerpHerpenstein/lnr-web) · [etherweb.og upload](https://etherscan.io/tx/0x8cc43a93402bf4194d89199f2004eac8693421810f00ddbbe20c2bc4b40b7b18) · [lnrforever.og upload](https://etherscan.io/tx/0xca69092b1a72112e498935beff08455514ad65b602f4b66772f9274f5981d232)

## Build a small experimental site

1. Use the [vanilla JavaScript template](https://github.com/Linagee-Name-Registrar/lnr-web-template) or [Mason's SolidJS template](https://github.com/mkeresty/lnr-web-template/tree/v2) as a reference. Preview a small standalone HTML page locally first. Use reviewed libraries and minimize the assets you need to upload.
2. Bundle the page and its required local CSS and JavaScript. The historical loader's `uploadNewFile` computes the uncompressed content hash and compresses the data before submitting `uploadAsset`. On a local mainnet fork, mine the upload and capture both the transaction hash and content hash.
3. With an authorized signer on the same fork, point your test name to it. The historical client calls `updateWebsite(labelBytes, pageHash, pageTxHash, data)`. Read the route back and verify the asset with the same retrieval steps before testing any application behavior.
4. A site can also put separate state updates in the contract's `NewState` events. Readers query the chosen name, sender and version. This lets an application refer to changing state without uploading the HTML again.

The upload, route update, retrieval and state-event steps above were verified against the deployed contract on a local Anvil fork. The historical templates include old tooling, testnet assets and historical gas examples. Start with local previews and the inspected contract interfaces. An upload or route update on mainnet is a public transaction and costs gas. Estimate with your actual payload and current fee settings before considering a mainnet publication. Data already published in mainnet transaction input can remain retrievable even after you change the route, so only upload material suitable for permanent public access.

## Linagee Web contract reference

The Ethereum mainnet `LNR_WEB_V1` contract uses the Linagee resolver to authorize route changes. The resolver and registrar are described in the [mainnet contract reference](/docs/contracts). `label` below is the `bytes32` `.og` label with the suffix excluded.

### Reads and route updates

| Public ABI function | Who can call it and what it does |
| --- | --- |
| `getWebsite(bytes32 label)` → `(bytes32 pageHash, bytes32 pageTxHash)` | Anyone can read the route as a struct. An unset route returns zero values. |
| `lnrWebsites(bytes32 label)` → `(bytes32 pageHash, bytes32 pageTxHash)` | Public mapping getter for the same route fields. |
| `lnrResolverAddress()` → `address` | Returns the fixed Linagee resolver address used for route authorization. The ABI has no administrative methods for changing it. |
| `updateWebsite(bytes32 label, bytes32 pageHash, bytes32 pageTxHash, bytes data)` | The caller must pass the resolver's `verifyIsNameOwner(label, caller)` check. Saves the two route hashes and emits `NewWebsite` with the supplied data. Clients should verify the referenced asset when resolving. |
| `updateState(bytes32 label, uint256 version, bytes state)` | Emits an event tagged with the caller's address. The contract accepts state entries from any caller and does not store a current-state value. Readers should select an expected sender and version. |

### Upload transactions

| Public ABI function | Who can call it and what it does |
| --- | --- |
| `uploadAsset(bytes32 assetHash, bytes32 nextChunk, string assetName, string assetHeaders, string assetDescription, bytes assetData)` | Anyone can submit a single asset. The data and optional next-chunk transaction hash are carried in calldata. The contract emits `NewAsset`. This is the shape expected by the example reader above. |
| `uploadAssets(bytes32[] assetHash, string[] assetName, string[] assetHeaders, string[] assetDescription, bytes[] assetData)` | Anyone can submit a batch using parallel arrays. The contract emits `NewAsset` for each name. Batch calldata has a distinct format and needs a reader that decodes this signature. |

| Event | Fields useful to an indexer |
| --- | --- |
| `NewAsset(bytes32 indexed assetHash, string assetName, string assetDescription)` | Filter by hash and use the transaction input to retrieve asset bytes. |
| `NewWebsite(bytes32 indexed domain, bytes data)` | Filter by label. The event contains the supplied data. Read the route hashes from contract state or from the update transaction. |
| `NewState(bytes32 indexed domain, address indexed user, uint256 version, bytes state)` | Filter by label and sender, then interpret the version and payload according to your application. |

[Verified Linagee Web source and ABI](https://sourcify.dev/server/v2/contract/1/0xfeae5e7264A193B56A1d351052C0515eabe6a455?fields=abi,sources) · [Historical loader ABI](https://github.com/DerpHerpenstein/lnr-web/blob/ed2cdeed0b5dba58bfef134bb94d14eb9853b5bc/abi/lnrWebAbi.json)

## Read a content contract with ERC-4804

[ERC-4804](https://eips.ethereum.org/EIPS/eip-4804) is final and specifies read-only `web3://` calls. It turns the address or supported name and the URL path into an EVM call. The [Linagee Ethereum CDN proposal](https://github.com/Linagee-Name-Registrar/ERC/blob/main/linagee_eip.md) is a separate draft. It describes using the resolver's `contentcontract` text record to choose a content contract for a `.og` site.

For example, the public record `getTextRecord(labelBytes, 'contentcontract')` for `ecdn.og` returns [`0x4F53Eae17346d6c0f96215Af157c7F8e093E17F1`](https://etherscan.io/address/0x4F53Eae17346d6c0f96215Af157c7F8e093E17F1), a deployed contract. A reader that understands both ERC-4804 and Linagee can translate a URL such as `web3://ecdn.og/simple-2.1.1-06b44bd.min.css`. The draft uses this [EthFS](https://ethfs.xyz/)-backed CDN example to show how different pages can refer to the same on-chain library instead of uploading duplicates.

The [`w3og` repository](https://github.com/Linagee-Name-Registrar/w3og) is an early gateway implementation that checks this text record. The record and contract address above were verified on Ethereum mainnet. Treat old gateway URLs and runtime requirements as historical, and check your client's `.og` support before relying on it.

### EthFS CDN public interface

The content contract named by `ecdn.og` reads files from EthFS. Its path-based fallback uses the mainnet [EthFS file store](https://etherscan.io/address/0x9746fD0A77829E12F8A9DBe70D7a322412325B91). Direct file calls accept a store address so a caller can choose a different compatible store. These calls were verified against the draft's CSS file on mainnet. No signer is needed.

| Public ABI entry | What it does |
| --- | --- |
| `resolveMode()` → `bytes32` | Returns `manual`. A compatible gateway sends the path as calldata so the contract can interpret it. |
| `getFile(string filename, address fileStore, bool returnRaw)` → `bytes` | Reads the file from the given store. `true` returns the bytes as stored and `false` Base64-decodes the stored content. |
| `getFileAsString(string filename, address fileStore, bool returnRaw)` → `string` | Reads the same content as a string. Use `getFile` for binary data. |
| `fallback(bytes path)` → `bytes` | Handles a path passed directly as calldata without a function selector. For a file path, it removes the leading slash and uses the fixed store. Paths ending in `.gz` return stored data. Other file paths use Base64 decoding. |

[Verified EthFS CDN source and ABI](https://sourcify.dev/server/v2/contract/1/0x4F53Eae17346d6c0f96215Af157c7F8e093E17F1?fields=abi,sources)
