The fastest way to narrow down a problem is to check the name’s detail page and the wallet’s activity. The detail page reads ownership from Ethereum. Search, wallet profiles, and NFT lists also depend on outside indexes, so they can show different results while an index catches up or a provider recovers.

## Register is disabled or the name is taken

- **Check availability** needs a normalized single label of up to 32 UTF-8 bytes, with or without `.og`. Try a lowercase label without spaces or a nested suffix. The validator can reject punctuation or characters that look alike. A historical registration can still appear in search even when the same spelling would fail the current registration rules.
- **Name is taken** means the original registration already has an owner. A name can be owned without resolving to an address or appearing as an ERC-721 NFT.
- **Name is available** reflects a read at that moment. If another wallet registered it before yours, check the current owner and search for another label.
- **Could not check availability** is a read error. Retry after it clears before concluding that a name is available. [Reserve](/reserve) · [Registration guide](/docs/manage-names)

## The wrong wallet or network is connected

Read-only browsing needs no wallet. For transactions, choose Ethereum Mainnet and check the account shown in the wallet, then compare it with **Owner** or **Controller** on the name detail page. A wrapped token owner controls transfer and unwrapping. The separate resolver controller can set primary resolution and edit text records. The unwrapped owner can assign or revoke that role.

If you changed accounts in the wallet, reopen **Name actions** before submitting. If you see **Transaction declined in your wallet**, the wallet rejected the request. Try again only if you intended to approve it. If a transaction is pending, check your wallet activity or follow its explorer link before submitting again. Confirm that the signing account has enough ETH on Ethereum Mainnet for the network fee. A transaction included on-chain can consume gas even when its execution fails. [Name permissions](/docs/manage-names) · [Ethereum transactions](https://ethereum.org/developers/docs/transactions/)

## Transfer or wrapping is unavailable

- If a `.og` recipient is rejected, make sure it currently resolves. Use the destination’s full Ethereum address if they have not set up resolution. Always verify the address with the recipient.
- If **Wrapping in progress** appears after **Transfer to wrapper**, return with the wallet that started the claim and use **Wrap name**. The ordinary transfer cannot proceed while the name is in wrapper custody without a token.
- If the previous owner only used **Create wrapper** and then transferred the unwrapped name, the new owner can create a fresh claim in **Wrapping**.
- If the page says the wrapping status changed or you no longer own the name, refresh the detail page and check the latest owner and wrapping state before retrying.
- To change a wrapped name’s controller, unwrap it first. If you still want it wrapped afterward, set the new controller while it is unwrapped and follow the three wrapping steps again. [Transfer and wrapping steps](/docs/manage-names)

## A name does not resolve or a record is missing

Ownership and resolution are independent. Search by name to find the registered label, or open the profile using the Ethereum address. A `.og` profile requires working forward resolution. To set primary resolution, use an eligible wallet and open **Name actions → Resolving**. See [Etherweb](/docs/etherweb) for the additional setup needed to use `.og` names for web content.

For **No record set**, verify the key you entered, including capitalization. For **Could not read the record**, retry when the public Ethereum endpoint is responding. Reading records works while disconnected. Writing or deleting a record requires the unwrapped owner or the appointed controller. [Managing records](/docs/manage-names)

## NFTs or artwork are missing from a profile

- **No NFTs found** means the responding indexer returned an empty collection for that page. Check that the profile address is correct and that you are looking for Ethereum Mainnet NFTs. An unwrapped `.og` registration belongs under **Names**.
- **NFT collection is temporarily unavailable** means the data source failed. Use **Try again** for an initial lookup. For a load-more failure, retry **Load more NFTs**. If the provider still fails, reload the profile to start the collection from the first page.
- A card with unavailable artwork can still represent an indexed NFT. Its media may be missing or slow to load. If the card has a marketplace link, use it to check the collection or token independently. [How profiles get their data](/docs/app-and-data)
