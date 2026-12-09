Linagee is a name registrar on Ethereum. A `.og` name is a readable label for an on-chain registration. You can hold it in your wallet, transfer it to another person, set up address resolution, or wrap it as an NFT. Apps that integrate Linagee can look up the name. Standard browser navigation and wallets without that integration may not recognize `.og`.

The original registrar has no renewal procedure or expiration timer. Registering a name does not charge a separate registrar fee, and Ethereum still charges gas for the transaction. You can check availability, ownership, and public records without connecting a wallet. [Register and manage names](/docs/manage-names)

## The Frontier registrar

On August 8, 2015, Linagee deployed the GlobalRegistrar at Ethereum mainnet block 51,807. It let people claim human-readable names, transfer ownership, and associate names with Ethereum addresses. Linagee later showed the community how to use the deployment in the geth console and described it as unofficial. [Deployment transaction](https://etherscan.io/tx/0xf18ca6c25eafb634dac8256abe8bb2257f5ad2a1437221c22cbb6b870f97a9a7) · [Linagee’s original announcement](https://www.reddit.com/r/ethereum/comments/3iau5v/name_registrar_is_awesome/)

## Rediscovery and the modern tools

In 2022, Mason Keresty rediscovered the registrar while reviewing contracts from Ethereum’s first 300,000 blocks. He built an interface that let people register and manage names without using a developer console. The community added an ERC-721 wrapper and a modern resolver. The `.og` presentation gives the old name records a recognizable suffix in the newer applications. [Project account of the rediscovery](https://github.com/mkeresty/linageev2/blob/main/public/about.md) · [Original web app](https://github.com/mkeresty/linagee_registrar) · [Contract reference](/docs/contracts)

In 2023, the project explored name normalization, JavaScript integrations, and serving on-chain websites from `.og` names. Those experiments connected the registrar to a wider effort to make Ethereum content accessible through `web3://` URLs. The project published a separate draft about Linagee and decentralized content delivery. [Etherweb guide](/docs/etherweb) · [Original draft discussion](https://ethereum-magicians.org/t/eip-linagee-name-registrar-and-ethereum-content-delivery-network/17596)

## Where it fits in NFT history

The 2015 registrar predates both [ENS](https://eips.ethereum.org/EIPS/eip-137) and the [ERC-721 standard](https://eips.ethereum.org/EIPS/eip-721). Its entries were distinct, ownable, and transferable years before the modern NFT interface was defined. Those properties explain why the project appears in historical NFT collections. A wrapped name is an ERC-721 token created by a later contract. The original name’s registration and the wrapper token’s mint are separate events with separate dates.

## Acknowledgments

The project’s original About page thanks Chriton, DerpHerpenstein, Adam McBride, Leonidas, and the Linagee community for their contributions.
