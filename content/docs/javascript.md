Use the Linagee JavaScript SDK to read public Ethereum data or submit transactions with a signer. Start with the library that matches your application.

| Package | Use it for | Verified versions |
| --- | --- | --- |
| [`@linagee/lnr-ethers`](https://www.npmjs.com/package/@linagee/lnr-ethers) | Node scripts, contract reads and signer-backed transactions | 1.3.0 with ethers 5.7.2 |
| [`@linagee/lnr-ethers-react`](https://www.npmjs.com/package/@linagee/lnr-ethers-react) | Read hooks and name utilities in a bundled React client | 1.2.0 with React 18 and ethers 5.7.2 |

Both releases specify `ethers@^5.7.2` and `@adraffy/ens-normalize@^1.9.0` as peers. Keep the ethers version on v5 for these examples. The React adapter is published under the `@linagee` scope. Older examples sometimes import the original [`@chriton/lnr-ethers-react`](https://github.com/Chriton/lnr-ethers-react) package.

The examples use the npm package's named `LNR` and `Constants` exports. The historical browser bundle exposed a global `LNR`, and the Linagee web app retains its own bundled copy for contract calls. Use the tables below when integrating the published npm versions and the [contract reference](/docs/contracts) when calling Ethereum directly.

## Read without a wallet

Install the Node library and its peers in your project.

```sh
npm install @linagee/lnr-ethers@1.3.0 ethers@5.7.2 @adraffy/ens-normalize@^1.9.0
```

Save the example as `read-linagee.cjs` and run `node read-linagee.cjs`. The named `LNR` export takes the ethers v5 namespace and a provider. Set `MAINNET_RPC_URL` if you want to use your own Ethereum mainnet endpoint.

```js
const { ethers } = require('ethers')
const { LNR } = require('@linagee/lnr-ethers')

const rpc = process.env.MAINNET_RPC_URL || 'https://ethereum-rpc.publicnode.com'
const provider = new ethers.providers.StaticJsonRpcProvider(rpc, 1)
const lnr = new LNR(ethers, provider)

async function main() {
  const name = 'linagee.og'
  const labelBytes = lnr.domainToBytes32(name)
  const owner = await lnr.owner(name)
  const resolvedAddress = await lnr.resolveName(name)
  const primaryName = resolvedAddress
    ? await lnr.lookupAddress(resolvedAddress)
    : null

  console.log({ labelBytes, owner, resolvedAddress, primaryName })
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
```

An owned name can resolve to `null`. Ownership comes from the registrar or wrapper. Forward and reverse resolution read the resolver, and depend on mappings configured by an authorized account.

| Method | Input and result |
| --- | --- |
| `owner(name)` | Takes a normalized `.og` name. Returns `null` if available or `[address, 'unwrapped' \| 'wrapped']` after registration. During a wrap in progress, check the three contracts as [the ownership reference](/docs/contracts) describes. |
| `resolveName(name)` | Forward lookup from a normalized `.og` name to its configured Ethereum address. Returns `null` without a mapping. |
| `lookupAddress(address)` | Reverse lookup from an Ethereum address to its primary `.og` name. Returns `null` without a mapping. |
| `verifyIsNameOwner(name, address)` | Returns the resolver's authorization check. Read actual ownership with `owner` or the underlying contracts. |
| `waitForWrap(name)` | Reads the pending wrapper claimant address or returns `null` when there is no claim. |
| `isUnwrappedOwner(name)` | Checks the current signer. Returns `[true, address]` for its unwrapped name or `[false, reason]`. If the signer owns the wrapped token, the result includes its address as a third item. |
| `getTextRecord(label, key)` | Reads a resolver text record for a bare label. An unset key returns an empty string. See the length note below. |
| `stringToBytes32(label)` / `bytes32ToString(bytes)` | Encode or decode the UTF-8 label. The encoder right-pads up to 32 bytes and accepts a full 32-byte label. Use the domain helpers to validate and handle `.og`. |
| `domainToBytes32(name)` / `bytes32ToDomain(bytes)` | Convert between a normalized `.og` name and its zero-padded label. The suffix is excluded from the bytes. |
| `normalize(name)` / `isNormalizedName(name)` | Normalize a name for comparison or check the original. Validation can throw for invalid characters. |
| `isValidDomain(name)` | Returns `[true, normalizedName]` or `[false, reason]` after a format check. Its normalization step can throw. |
| `isNormalizedBytes(bytes)` | Decodes, validates and checks that encoding the normalized name produces the original bytes. See [name format and legacy labels](/docs/contracts). |

The text helpers in `1.3.0` use ethers v5's `formatBytes32String`. Pass a **bare label** to `getTextRecord(label, key)`, `setTextRecord(label, key, value)`, and `unsetTextRecord(label, key)`. Those helpers accept up to 31 UTF-8 bytes. For the full 32-byte label range, convert a normalized domain with `domainToBytes32` and call the underlying resolver directly. The direct read returns an empty string when the key is absent.

```js
const bytes = lnr.domainToBytes32('ecdn.og')
const content = await lnr.resolverContract.getTextRecord(bytes, 'contentcontract')
```

The instance's `linageeContract`, `resolverContract` and `wrapperContract` are ethers contract objects. The class exposes `LNR.LINAGEE_ADDRESS`, `LNR.RESOLVER_ADDRESS` and `LNR.WRAPPER_ADDRESS`. The `Constants` export provides `lnrAddress`, `lnrAbi`, `lnrWrapperAddress`, `lnrWrapperAbi`, `lnrResolverAddress`, `lnrResolverAbi` and `zeroAddress` for integrations that build their own contract instances.

## Sign transactions on a local fork

Use [Anvil](https://www.getfoundry.sh/anvil/index.html) to bring the deployed contracts into a local test chain. The chain ID check and fixed loopback RPC in this example keep the writes on the fork. Use Anvil's funded test accounts for this example.

```sh
anvil --fork-url https://ethereum-rpc.publicnode.com --host 127.0.0.1 --port 8545 --chain-id 31337
```

```js
const { randomBytes } = require('node:crypto')
const { ethers } = require('ethers')
const { LNR } = require('@linagee/lnr-ethers')

async function main() {
  const provider = new ethers.providers.JsonRpcProvider('http://127.0.0.1:8545')
  if ((await provider.getNetwork()).chainId !== 31337) {
    throw new Error('Expected a local Anvil fork with chain ID 31337')
  }

  const signer = provider.getSigner(0)
  const lnr = new LNR(ethers, signer)
  const name = 'lnr-docs-' + randomBytes(6).toString('hex') + '.og'
  const transaction = await lnr.reserve(name)
  const receipt = await transaction.wait()
  if (receipt.status !== 1) throw new Error('Registration failed')

  console.log(name, await lnr.owner(name))
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
```

| Write | SDK call |
| --- | --- |
| Claim a free name | `reserve(name)` |
| Transfer an unwrapped name | `transfer(toAddress, name)` |
| Create the claim before transferring into wrapper custody | `createWrapper(name)` |
| Mint the NFT after moving the label to the wrapper | `wrap(name)` exists, but it runs an unwrapped-owner precheck before minting. Use `wrapperContract.wrap(bytes)` for this stage as shown below. |
| Transfer a wrapped NFT as its current owner | `safeTransferFrom(fromAddress, toAddress, name)` is the SDK helper. The web app’s wallet-to-wallet transfer uses `wrapperContract.transferFrom(fromAddress, toAddress, tokenId)`. |
| Unwrap as the token owner | `unwrap(name)` |
| Set or clear the signer's primary name | `setPrimary(name)`, `unsetPrimary()` |
| Assign or remove a resolver controller as the unwrapped owner | `setController(name, address)`, `unsetController(name)` |
| Edit resolver text as an authorized signer | `setTextRecord(label, key, value)`, `unsetTextRecord(label, key)` |

For a multi-transaction wrap, use the same contract methods as the web app. In order, mine `wrapperContract.createWrapper(bytes)`, check that `wrapperContract.waitForWrap(bytes)` returns your signer, mine `linageeContract.transfer(bytes, LNR.WRAPPER_ADDRESS)`, then mine `wrapperContract.wrap(bytes)`. Verify `wrapperContract.nameToId(bytes)` and `wrapperContract.ownerOf(tokenId)` afterward. For unwrapping at the contract level, call `wrapperContract.unwrap(tokenId)` from the token owner. The SDK's `transfer` takes the recipient **first**, while the registrar contract's `transfer` takes the label bytes first. [Contract and permissions reference](/docs/contracts)

Gas estimation for the SDK's `safeTransferFrom` helper reverted in a wallet-to-wallet test on an Anvil mainnet fork. The `transferFrom` route passed for the same setup. For transfers to contracts, check that the recipient can receive and manage the NFT, and test the ERC-721 receiver behavior separately.

The write helpers in `1.3.0` return a transaction response. Wait for a successful receipt and re-read the resulting state. A method's client-side ownership check is a convenience. The deployed contracts enforce who can make the change.

The web app repository includes `npm run test:chain` and `npm run test:wallet` for Anvil-based verification. These use test accounts on a loopback mainnet fork and exercise both wrapped and unwrapped transfers. [App and test setup](/docs/app-and-data)

## Read from React

Install the adapter alongside React 18, ethers v5 and the normalization peer. Use the adapter in a bundled client component such as this one for the Next.js App Router.

```sh
npm install @linagee/lnr-ethers-react@1.2.0 ethers@5.7.2 @adraffy/ens-normalize@^1.9.0
```

```jsx
'use client'

import { ethers } from 'ethers'
import { LnrConfigProvider, useLnrGetAddress } from '@linagee/lnr-ethers-react'

const provider = new ethers.providers.StaticJsonRpcProvider(
  'https://ethereum-rpc.publicnode.com',
  1
)

function Resolution({ name }) {
  const { address, error, hasError, loading } = useLnrGetAddress(name)

  if (loading) return <p>Looking up {name}…</p>
  if (hasError) return <p>{error || 'Could not resolve the name.'}</p>

  return <p>{address || 'No address is set for this name.'}</p>
}

export default function LinageeExample() {
  return (
    <LnrConfigProvider config={{ provider }}>
      <Resolution name="linagee.og" />
    </LnrConfigProvider>
  )
}
```

Each hook returns the named value below alongside `loading`, `hasError` and `error`. Handle a pending or missing result when rendering. For controller and record hooks, pass the bare label and keep the same 31-byte caveat.

| React hook | Result field |
| --- | --- |
| `useLnrGetAddress(name)` | `address` from forward resolution of a `.og` name |
| `useLnrGetPrimaryName(address)` | `name` from the address's reverse lookup |
| `useLnrGetController(label)` | `controller` from the resolver's controller mapping |
| `useLnrGetTextRecord(label, key)` | `textRecord` from the resolver's key-value records |
| `useLnrIsValidDomain(name)` | `isValidDomain`, a format check |
| `useLnrIsNormalizedName(name)` | `isNormalizedName`, whether the name is already in normalized form |
| `useLnrIsNormalizedBytes(bytes)` | `isNormalizedBytes`, whether a `bytes32` label encodes a normalized name |

`LnrConfigProvider` receives a `config` with an ethers provider. The adapter also exposes the eight encoding and validation helpers under `lnr.utils`. They have the same names as the synchronous `LNR` methods in the table above. The published `1.2.0` declarations reference an older internal package path, and direct Node imports can fail on its extensionless module imports. For a typed integration, verify the declarations in your bundler or define a small typed adapter over the contract ABI.

[SDK source](https://github.com/Linagee-Name-Registrar/lnr-ethers) · [React adapter source](https://github.com/Linagee-Name-Registrar/lnr-ethers-react) · [Historical docs](https://github.com/Linagee-Name-Registrar/lnr-docs)
