Use the Linagee app to find a `.og` name, see who owns it, and manage names held by your wallet. Search, profiles, availability checks, and public records work without connecting a wallet. To change anything on-chain, connect the account that has permission and switch to Ethereum Mainnet.

## Find a name or profile

- Enter a label such as `linagee` or a name such as `linagee.og` in [Names](/names). Open the matching result to see its owner, wrapping status, primary address, and controller when those fields are set.
- Enter an Ethereum address in the search box to open its profile. A profile separates the address’s Linagee **Names** from its indexed Ethereum **NFTs**. Use **Load more NFTs** when more pages are available.
- A profile link such as `/profile/example.og` uses the resolver to find an address. If the name does not currently resolve, search with the wallet’s Ethereum address instead. The name’s detail page can still show who owns it.

## Register a name

1. Open [Reserve](/reserve) and enter the label with or without `.og`. Use a normalized, single label of up to 32 UTF-8 bytes. The `.og` suffix does not count toward that limit. Some Unicode characters use more than one byte, so a name can hit the byte limit with fewer than 32 characters.
2. Select the magnifying glass (**Check availability**). The result reflects ownership when the check ran. Someone else can register the label before your transaction confirms.
3. If the name is available, use the plus button to connect your wallet, then use it again to register. Review the Ethereum Mainnet transaction in your wallet and wait for confirmation.
4. Open the name’s detail page and verify the owner address. An indexed search or profile can take longer to reflect the change.

The registration call has no separate registrar fee. You still need ETH on Ethereum Mainnet to pay the network gas fee. A confirmed registration gives the wallet ownership of the label in the original registrar. Wrapping and setting up resolution are separate transactions. [Name format and normalization](/docs/normalization) · [Reserve page source](https://github.com/mkeresty/linageev2/blob/main/app/reserve/page.js) · [Ethereum gas fees](https://ethereum.org/developers/docs/gas/)

## Transfer a name

1. Open the name’s detail page and select **Name actions**, then **Transfer**.
2. Enter the destination’s Ethereum address, a resolving `.og` name, or its bare label. The app resolves a `.og` recipient to an address before sending. Confirm that address with the recipient, since the address a name resolves to can differ from the address that owns it.
3. Select **Send transfer**, approve it in your wallet, and verify the new owner after confirmation.

An **unwrapped** transfer changes the owner in the original registrar. A **wrapped** transfer changes the owner of the ERC-721 token. The wrapper contract still holds the underlying name. If the detail page says **Wrapping in progress**, finish wrapping before using the ordinary transfer flow.

The recipient should review the name’s primary resolution, controller, and text records separately after a transfer. These settings can have a different lifecycle from ownership. [Transfer source](https://github.com/mkeresty/linageev2/blob/main/components/Modals/SubModals/Transfer.js) · [Contract guide](/docs/contracts)

## Wrap or unwrap a name

Open **Name actions → Wrapping** with the owner wallet. Wrapping proceeds through three separate Ethereum transactions.

1. **Create wrapper** records your claim for this name and leaves it in your wallet’s custody.
2. **Transfer to wrapper** moves the underlying registration into the wrapper contract. The name then shows **Wrapping in progress**.
3. **Wrap name** finishes the process and mints the ERC-721 token to your wallet.

If you stop midway, return with the same account and use the next enabled action. A new owner can make a fresh claim if the old owner only finished **Create wrapper** before transferring the unwrapped name. Avoid sending directly to the wrapper outside the **Wrapping** flow.

To reverse the process, open **Wrapping → Unwrap name** as the current token owner. Once confirmed, the underlying name belongs to that wallet in the registrar and the wrapped token ceases to represent it. [Wrapping source](https://github.com/mkeresty/linageev2/blob/main/components/Modals/SubModals/Wrap.js) · [Browser wallet tests](https://github.com/mkeresty/linageev2/blob/main/tests/registrar.wallet.cjs)

## Set resolution, a controller, or a text record

**Ownership** controls transfer and wrapping. **Resolution** maps a name to an address. A **primary name** is the name returned when an app looks up an address. **Controller** is a separate permission to work with the resolver. The owner and the address a name resolves to can be different.

| Connected account | Transfer or wrap | Set or remove controller | Set primary name or edit records |
| --- | --- | --- | --- |
| Unwrapped owner | Yes | Yes | Yes |
| Wrapped token owner | Yes | Unwrap first | Only if also the controller |
| Delegated controller | Only if also the owner | Only if also the unwrapped owner | Yes |
| Visitor or unrelated wallet | No | No | Read public records |

In **Name actions → Resolving**, use **Set primary name** to set this name as your connected address’s primary or **Unset primary name** to remove it. As the unwrapped owner, enter a controller’s Ethereum address and select **Set controller**. Use **Unset controller** to revoke the role. If you want a controller while the name is wrapped, set one before wrapping.

In **Name actions → Records**, enter a key such as `bio` and select **Read record**. If your wallet has permission, enter a value and select **Save record**, or select **Delete record** to clear the current value. Text records are public. Do not enter passwords or private information. Clearing a record does not erase past on-chain data. [Resolver permission tests](https://github.com/mkeresty/linageev2/blob/main/tests/chain/registrar.test.cjs) · [Troubleshooting](/docs/troubleshooting)
