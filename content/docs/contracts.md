## How the contracts fit together

One `.og` label can have an owner, a wrapped token, a resolver address, and a website route at the same time. All of those refer to the same normalized label key, but they are stored separately. [Name format and normalization](/docs/normalization)

1. **Registrar ownership comes first.** The original registrar tracks who directly holds the name. If a wallet owns the name directly, that wallet controls its transfer and can assign a resolver controller.
2. **Wrapping changes how ownership is represented.** The wrapper becomes the registrar's direct owner. The ERC-721 token holder controls the wrapped name through the wrapper. Unwrapping returns the original registrar entry to the token holder.
3. **The resolver provides identity records.** It consults the original registrar when checking the direct owner and lets a designated controller manage resolution and text records. As long as a name is wrapped, a controller is needed to edit those records from a wallet. ERC-721 token approvals and resolver controller permissions serve different purposes.
4. **EtherWeb adds a content route.** The historical LNR Web contract asks the resolver whether an account can publish a route for the label. The separate ERC-4804 experiment uses a resolver text record to point to a content contract. A name may resolve to a wallet address and serve content independently. [EtherWeb architecture and function reference](/docs/etherweb)
5. **The subgraph indexes selected changes.** It follows the original registrar and wrapper so the app can search names and list holdings efficiently. Use the contracts to verify current ownership or permissions before sending a transaction. [Linagee subgraph](/docs/subgraph)

## Deployments

The main app uses Ethereum mainnet (chain ID 1). Compare the chain and complete contract address before signing a transaction.

| Contract | Ethereum mainnet address | Role |
| --- | --- | --- |
| Original registrar | [`0x5564886ca2C518d1964E5FCea4f423b41Db9F561`](https://etherscan.io/address/0x5564886ca2c518d1964e5fcea4f423b41db9f561) | Stores the original name and its owner. |
| Wrapper | [`0x2Cc8342d7c8BFf5A213eb2cdE39DE9a59b3461A7`](https://etherscan.io/address/0x2cc8342d7c8bff5a213eb2cde39de9a59b3461a7) | Holds wrapped names and tracks ownership of their ERC-721 tokens. |
| Resolver | [`0x6023E55814DC00F094386d4eb7e17Ce49ab1A190`](https://etherscan.io/address/0x6023e55814dc00f094386d4eb7e17ce49ab1a190) | Stores address mappings, primary names, controllers, and text records. |
| LNR Web | [`0xfeae5e7264A193B56A1d351052C0515eabe6a455`](https://etherscan.io/address/0xfeae5e7264a193b56a1d351052c0515eabe6a455) | On-chain website tooling. See [EtherWeb](/docs/etherweb) for its relationship to web3 URLs. |

The [legacy deployment table](https://github.com/Linagee-Name-Registrar/lnr-docs/blob/main/docs/developer-quickstart/contracts.mdx) also records an LNR Web deployment on [Sepolia](https://sepolia.etherscan.io/address/0xB78432f741d50Ae010aa7bedaC46f010C46B8F98). Treat it as a historical testnet reference. The app’s name workflows run on mainnet.

## Names and ownership

The original registrar keys each entry by `bytes32`. The app encodes the UTF-8 label and pads it with zero bytes. For example, the on-chain key for `linagee.og` is the encoding of `linagee` without the suffix. Keep the exact key when reading historical names. The original registrar distinguishes different byte sequences, including different capitalization. The app applies normalization rules to new registrations and to name resolution in the modern interface.

Call `owner(bytes32)` on the original registrar to read direct ownership. A zero address indicates no current owner. If the wrapper has custody, read `nameToId(bytes32)` and then `ownerOf(uint256)` to identify the ERC-721 owner. A name in wrapper custody can still be awaiting the final mint. In that state `waitForWrap(bytes32)` identifies its recorded claimant.

| Operation | Contract path |
| --- | --- |
| Register an available name | Registrar `reserve(bytes32)` |
| Transfer an unwrapped name | Registrar `transfer(bytes32,address)` |
| Wrap a name | Wrapper `createWrapper(bytes32)`, registrar transfer to the wrapper, then wrapper `wrap(bytes32)` |
| Transfer a wrapped name | Wrapper ERC-721 transfer for the token ID |
| Unwrap a name | Wrapper `unwrap(uint256)` restores direct ownership to the token holder |

Use the app’s [Wrapping workflow](/docs/manage-names) for the custody transition. It checks which step applies before sending each transaction. Verify ownership after a write confirms. The original registrar predates ERC-721 and application-level naming rules. [App ownership implementation](https://github.com/mkeresty/linageev2/blob/main/utils/nameUtils.js) · [Mainnet-fork contract tests](https://github.com/mkeresty/linageev2/blob/main/tests/chain/registrar.test.cjs)

## Resolver permissions

Forward resolution answers “which address does this `.og` name point to?” Reverse lookup answers “which primary name is associated with this address?” The modern resolver exposes `resolve(string)` and `primary(address)`. These are separate from the original registrar’s address records. It also exposes `getTextRecord(bytes32,string)` for public text records. Text written to the chain is public, and deleting a record clears its current value while prior transactions remain in chain history.

The original registrar owner can assign or clear a controller. That controller can manage the name’s primary mapping and text records. For a wrapped name, the wrapper holds the registrar record and the assigned controller handles resolver writes. If a wrapped name needs a controller, set one before wrapping or unwrap to assign one. Review the existing primary mapping, controller, and records after acquiring a name. Ownership and resolution are stored separately. [Resolver implementation](https://github.com/Linagee-Name-Registrar/lnr_resolver_hardhat/blob/deployed/contracts/LNR_RESOLVER_V3.sol) · [Name management guide](/docs/manage-names)

## Original registrar function reference

The original registrar stores ownership and its own legacy name records. A `bytes32` name argument in these signatures is the original label key. The modern resolver stores its data in a separate contract. [Verified registrar source](https://etherscan.io/address/0x5564886ca2c518d1964e5fcea4f423b41db9f561#code) · [Historical ABI](https://www.ethereumhistory.com/contract/0x5564886ca2c518d1964e5fcea4f423b41db9f561)

### Lookups

| Function | Return value and purpose |
| --- | --- |
| `owner(bytes32)` | `address`. Current direct owner, including the wrapper for a name in wrapper custody. |
| `addr(bytes32)` | `address`. Forward address in the original registrar’s legacy record. |
| `name(address)` | `bytes32`. Reverse name key in the original registrar for an address. |
| `content(bytes32)` | `bytes32`. Reads a stored reference to content in the original registrar. |
| `register(bytes32)` | `address`. Reads the stored legacy sub-registrar address. |
| `subRegistrar(bytes32)` | `address`. Historical interface entry. Use `register(bytes32)` to retrieve the stored sub-registrar in this deployment. |

### Transactions and legacy entry points

| Function | Effect and caller |
| --- | --- |
| `reserve(bytes32)` | Claims an unowned key for the caller. Check ownership after confirmation to verify the claim. |
| `transfer(bytes32,address)` | Moves direct ownership to the supplied address. The caller must be the current direct owner. |
| `disown(bytes32)` | Lets the direct owner relinquish the name and remove its legacy record. |
| `setAddress(bytes32,address,bool)` | Lets the direct owner set the legacy forward address. The final flag also selects the name as the legacy reverse mapping for that address when true. |
| `setContent(bytes32,bytes32)` | Lets the direct owner store a legacy content reference. |
| `setSubRegistrar(bytes32,address)` | Lets the direct owner store a legacy sub-registrar address. |
| `Registrar()` | Historical callable placeholder in the verified source with an empty body. |

The historical ABI also lists a payable fallback. The app calls the named functions and sends no ETH value with a reservation. Transaction gas is separate. Registrar changes can emit `Changed` and `PrimaryChanged`. These are the original registrar’s logs, distinct from the modern resolver’s logs.

## Wrapper function reference

The wrapper records a pending claimant, receives the original registrar record, and mints an ERC-721 token. The original registrar then reports the wrapper as direct owner. The token’s `ownerOf` is the relevant holder lookup. The wrapper’s administrative owner is a separate role. [Verified wrapper source and ABI](https://repo.sourcify.dev/1/0x2Cc8342d7c8BFf5A213eb2cdE39DE9a59b3461A7)

### Name and token lookups

| Function | Return value and purpose |
| --- | --- |
| `nameBytes()` | `address`. Original registrar used by the wrapper. |
| `getNameOwner(bytes32)` | `address`. Original registrar owner for a name key. This returns the wrapper for a name already in custody. |
| `waitForWrap(bytes32)` | `address`. Recorded claimant during the wrapping workflow. |
| `nameToId(bytes32)` | `uint256`. Maps a name key to its wrapper token ID. The app uses this with registrar custody to identify the wrapping state. |
| `idToName(uint256)` | `bytes32`. Maps a wrapper token ID back to the original name key. |
| `ownerOf(uint256)` | `address`. Holder of an existing token. |
| `balanceOf(address)` | `uint256`. Number of wrapper tokens held by an address. |
| `getApproved(uint256)` | `address`. Per-token approved account, or the zero address when no account is approved. |
| `isApprovedForAll(address,address)` | `bool`. Whether a holder authorized the given operator across their wrapper tokens. |
| `name()` | `string`. ERC-721 collection name. |
| `symbol()` | `string`. ERC-721 collection symbol. |
| `tokenURI(uint256)` | `string`. Metadata URI for an existing token. |
| `totalSupply()` | `uint256`. Number of existing wrapper tokens. |
| `tokenByIndex(uint256)` | `uint256`. Token ID at the given global enumeration index. |
| `tokenOfOwnerByIndex(address,uint256)` | `uint256`. Token ID at the given index in a holder’s enumeration. |
| `supportsInterface(bytes4)` | `bool`. Whether the wrapper advertises the given interface ID. |

### Wrapping, approvals, and transfers

| Function | Effect and caller |
| --- | --- |
| `createWrapper(bytes32)` | Records the direct owner as the wrapping claimant while wrapping is enabled. The name still belongs directly to that owner at this step. |
| `wrap(bytes32)` | Lets the recorded claimant mint the token once the wrapper has custody and wrapping is enabled. |
| `unwrap(uint256)` | Lets the token holder burn the token and transfer the original record back to their address. |
| `approve(address,uint256)` | The holder or an authorized operator grants per-token approval. |
| `setApprovalForAll(address,bool)` | The holder sets or removes operator approval across their wrapper tokens. |
| `transferFrom(address,address,uint256)` | An authorized holder, approved account, or operator transfers a token. This is the path used by the app for a wrapped-name transfer. |
| `safeTransferFrom(address,address,uint256)` | Transfers a token as an authorized caller and checks that a contract recipient accepts ERC-721 tokens. |
| `safeTransferFrom(address,address,uint256,bytes)` | The safe transfer overload that also passes data to the receiving contract. |

### Legacy forwarding and administration

The forwarding methods call the original registrar from wrapper custody. They require the token holder as caller and the wrapper’s forwarding feature to be enabled. For the modern primary name, controller, and text records, use the resolver.

| Function | Effect or return value |
| --- | --- |
| `proxySetAddress(uint256,address,bool)` | Forwards a legacy address or reverse-selection update for the token’s name. |
| `proxySetContent(uint256,bytes32)` | Forwards a legacy content-reference update for the token’s name. |
| `proxySetSubRegistrar(uint256,address)` | Forwards a legacy sub-registrar update for the token’s name. The ABI labels this entry point payable. |
| `owner()` | `address`. Reads the wrapper’s Ownable administrator. |
| `changeProxyAvail()` | Administrator toggles the legacy forwarding feature. |
| `changeWrapEnabled()` | Administrator toggles whether wrapping can be initiated and finalized. |
| `setBaseURI(string)` | Administrator changes the base used for token metadata URIs. |
| `transferOwnership(address)` | Administrator transfers the wrapper’s administrative role. |
| `renounceOwnership()` | Administrator clears the wrapper’s administrative role. |

The wrapper emits `Wrapped` and `Unwrapped` alongside ERC-721 `Transfer` logs. ERC-721 also defines `Approval` and `ApprovalForAll` logs. Use those events to track token actions and read the current owner from the relevant contract. [ERC-721 standard](https://eips.ethereum.org/EIPS/eip-721)

## Resolver function reference

Use the resolver proxy address from the deployment table with the implementation’s ABI. The [ERC-1967 proxy](https://repo.sourcify.dev/1/0x6023E55814DC00F094386d4eb7e17Ce49ab1A190) forwards calls to the implementation and retains resolver storage at the proxy address. A mainnet storage read on December 9, 2026 identified [`0xdb50876f0924F67916C9891c9f369c8103dA1506`](https://repo.sourcify.dev/1/0xdb50876f0924F67916C9891c9f369c8103dA1506) as the implementation. The linked verified source and ABI are the basis of this function list. Check the implementation address when integrating at a later date.

### Lookups

| Function | Return value and purpose |
| --- | --- |
| `resolve(string)` | `address`. Forward address for a single label with the `.og` suffix. |
| `getResolveAddress(bytes32)` | `address`. Forward address lookup by the raw name key. |
| `resolveAddress(bytes32)` | `address`. Public getter for the same forward address mapping. |
| `primary(address)` | `bytes32`. Reverse lookup from address to the current primary name key. |
| `controller(bytes32)` | `address`. Designated resolver controller for a name key, or the zero address when unset. |
| `getTextRecord(bytes32,string)` | `string`. Text for a key on a name. An unset key reads as an empty string. |
| `userTextRecords(bytes32)` | `bool`. Getter for the record structure’s `initialized` flag. Use `getTextRecord` for text values. |
| `verifyIsNameOwner(bytes32,address)` | `bool`. Tests the resolver’s direct registrar owner or controller authorization rule. |
| `lnrAddress()` | `address`. Original registrar consulted for ownership checks. |

### Name and record transactions

| Function | Effect and caller |
| --- | --- |
| `setController(bytes32,address)` | The direct registrar owner sets a resolver controller. |
| `unsetController(bytes32)` | The direct registrar owner clears the controller. |
| `setPrimary(bytes32)` | A direct owner or designated controller associates the name with the caller’s address and sets the reverse mapping. |
| `unsetPrimary()` | The caller clears the primary mapping for their own address. |
| `setTextRecord(bytes32,string,string)` | A direct owner or designated controller writes a text value. |
| `unsetTextRecord(bytes32,string)` | A direct owner or designated controller clears a text value. |

### Proxy lifecycle and ownership

| Function | Effect or return value |
| --- | --- |
| `owner()` | `address`. Reads the resolver’s Ownable administrator through the proxy. |
| `initialize()` | One-time initialization entry point used when setting up a deployment. |
| `proxiableUUID()` | `bytes32`. UUPS compatibility identifier exposed by the implementation directly. |
| `transferOwnership(address)` | Administrator transfers the resolver’s administrative role. |
| `renounceOwnership()` | Administrator clears the resolver’s administrative role. |
| `upgradeTo(address)` | Authorized administrator changes the implementation through the proxy. |
| `upgradeToAndCall(address,bytes)` | Authorized administrator changes the implementation and calls it as part of the same transaction. |

The proxy’s ABI contains fallback and receive entries, which forward into the implementation. Resolver consumers use its named lookup and record functions through the proxy. The resolver emits `NewController`, `NewPrimary`, and `SetTextRecord`. It also exposes inherited ownership and upgrade events, separate from changes to any name. [ERC-1967 proxy storage slots](https://eips.ethereum.org/EIPS/eip-1967)
