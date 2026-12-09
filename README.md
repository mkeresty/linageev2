This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/basic-features/font-optimization) to automatically optimize and load Inter, a custom Google Font.

## Verification

Use Node.js 22. Install the dependencies and Chromium before running the browser suite.

```sh
npm ci
npx playwright install chromium
npm test
npm run test:unit
```

The browser suite uses local Graph and NFT API fixtures. It covers search, exact matches, pagination, profiles, artwork and metadata, reservation lookup, public text records, navigation, informational pages, clipboard and theme.

Install [Anvil](https://www.getfoundry.sh/anvil/index.html) and add it to your PATH for the Ethereum suites.

```sh
npm run test:chain
npm run test:wallet
npm run test:coverage
npm run build
```

Both Ethereum suites fork mainnet and execute writes against loopback Anvil nodes using funded test accounts. The contract suite checks ownership, wrapping and unwrapping, primary names, controllers, and text records. The wallet suite drives the same actions from the browser with an injected test wallet. Set `MAINNET_FORK_RPC_URL` to override the fork source or `MAINNET_FORK_BLOCK` to pin a block. The browser tests do not pair a real mobile wallet or execute a fiat on-ramp transaction.

The browser lifecycle matrix starts by registering a fresh name on the site. It runs every ordering of one wrap, unwrap, transfer, and primary-name resolution where wrap comes before unwrap. Each of the 12 orders runs with an Ethereum address, a `.og` name, and a bare name as the recipient. Immediately after each transfer it checks access for the former and new owners, verifies forward and reverse resolution, and creates, reads, updates, and deletes a text record. The tests configure recipient names and resolver delegation in the browser and verify each transaction receipt and the resulting contract and UI state.

The coverage command runs the unit, browser and contract suites and writes an HTML report to `coverage/index.html`. Set `LINAGEE_PLAYWRIGHT_WORKERS=3` to run browser cases concurrently, with a separate fork for each wallet worker. The command requires 100% of first-party lines, statements, branches, and functions. All first-party JavaScript files in `app`, `components`, `config`, `context`, and `utils` are counted, including unexecuted files. The bundled Linagee library is excluded from source coverage. Its deployed contract behavior is exercised in the fork suites.

The app reads name search and owned-name lists from the server-only `SUBGRAPH_URL`. NFT profiles use OpenSea when its optional server URL and API key are configured, and can start a new collection lookup via Blockscout if OpenSea is unavailable. WalletConnect uses the public `NEXT_PUBLIC_WALLETCONNECT_ID`.

## Documentation

Open `/docs` for the Linagee user and developer guides. The Markdown articles live in [`content/docs`](content/docs) and the navigation is defined in [`app/docs/topics.js`](app/docs/topics.js). The app bundles the articles with the build. To add a guide, add its Markdown file, list it in the navigation, create its route under `app/docs`, and update the article list in `tests/docs.spec.cjs`.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.
