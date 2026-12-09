const assert = require('node:assert/strict');
const { test } = require('node:test');
const { ethers } = require('ethers');
const { captureCoverage, createLoader } = require('./support/source.cjs');

const owner = '0x1111111111111111111111111111111111111111';
captureCoverage('services');

function environment(t, env) {
  const previous = new Map(Object.keys(env).map(key => [key, process.env[key]]));
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  t.after(() => {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

test('the NFT route handles invalid JSON, incomplete provider configuration and network-level OpenSea failures', async t => {
  environment(t, { OPENSEA_SERVER_URL: undefined, OPENSEA_API_KEY: undefined, BLOCKSCOUT_NFT_API_URL: undefined });
  const loadSource = createLoader();
  const { POST } = loadSource('app/api/nfts/route.js');
  const request = json => new Request('http://localhost/api/nfts', { method: 'POST', body: json });
  const invalid = await POST(request('{'));
  assert.equal(invalid.status, 400);

  const endpoints = [];
  t.mock.method(globalThis, 'fetch', url => {
    endpoints.push(url.href);
    if (url.hostname === 'opensea.example') return Promise.reject(new Error('OpenSea connection reset'));
    return Promise.resolve(Response.json({ items: [{ id: '7', token: { name: 'Collection' } }] }));
  });
  const body = JSON.stringify({ field: 'owner', value: owner });
  const fallback = await POST(request(body));
  assert.equal(fallback.status, 200);
  assert.deepEqual((await fallback.json()).results, { nfts: [{ identifier: '7', name: 'Collection' }], nextPage: null });
  assert.deepEqual(endpoints, ['https://eth.blockscout.com/api/v2/addresses/' + owner + '/nft']);

  process.env.OPENSEA_SERVER_URL = 'https://opensea.example/api/v2';
  process.env.OPENSEA_API_KEY = 'fixture';
  const recovered = await POST(request(body));
  assert.equal(recovered.status, 200);
  assert.equal(endpoints.length, 3);
  assert.match(endpoints[1], /^https:\/\/opensea.example/);
  assert.equal(endpoints[2], endpoints[0]);
});

test('the wallet gallery uses the canonical HTTPS artwork and metadata for wrapped Linagee names', async t => {
  environment(t, { OPENSEA_SERVER_URL: 'https://opensea.example', OPENSEA_API_KEY: 'fixture', BLOCKSCOUT_NFT_API_URL: undefined });
  const { POST } = createLoader()('app/api/nfts/route.js');
  const contract = '0x2Cc8342d7c8BFf5A213eb2cdE39DE9a59b3461A7';
  const staleImage = 'http://api.linagee.vision:8080/image/69396';
  const otherImage = 'https://example.org/123.svg';
  const legacyItem = { contract, identifier: '69396', image_url: staleImage };
  const otherItem = { contract: owner, identifier: '123', image_url: otherImage };
  const invalidItem = { contract, identifier: '../other', image_url: otherImage };
  const updated = {
    ...legacyItem,
    image_url: 'https://metadata.linagee.vision/image/69396',
    metadata_url: 'https://metadata.linagee.vision/69396',
  };
  let useOpenSea = true;
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.hostname === 'opensea.example') {
      return useOpenSea ? Response.json({ nfts: [legacyItem, otherItem, invalidItem] }) : new Response(null, { status: 503 });
    }
    return Response.json({ items: [legacyItem, otherItem].map(item => ({
      id: item.identifier, token: { address_hash: item.contract }, image_url: item.image_url,
    })) });
  });
  const read = () => POST(new Request('http://localhost/api/nfts', { method: 'POST', body: JSON.stringify({ field: 'owner', value: owner }) }));
  assert.deepEqual((await (await read()).json()).results.nfts, [updated, otherItem, invalidItem]);

  useOpenSea = false;
  const fallback = (await (await read()).json()).results.nfts;
  assert.equal(fallback[0].image_url, updated.image_url);
  assert.equal(fallback[0].metadata_url, updated.metadata_url);
  assert.equal(fallback[1].image_url, otherImage);
});

test('query helpers surface missing upstream configuration and malformed transport failures', async t => {
  const loadSource = createLoader();
  const { queryDomains } = loadSource('utils/Graph.js');
  const { callAPI } = loadSource('utils/utils.js');
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({}, { status: 503 }));
  await assert.rejects(queryDomains(undefined, 'name', {}), /Subgraph URL is missing/);
  assert.equal(mock.mock.callCount(), 0);
  await assert.rejects(queryDomains('https://graph.example', 'name', {}), /Subgraph request failed/);
  await assert.rejects(callAPI('graph', {}, new AbortController().signal), /The request failed. Try again/);
});

test('wallet configuration reports a missing public project identifier during initialization', t => {
  environment(t, { NEXT_PUBLIC_WALLETCONNECT_ID: undefined });
  const loadSource = createLoader({
    '@web3modal/wagmi/react/config': {},
    wagmi: {},
    'wagmi/chains': {},
  });
  assert.throws(() => loadSource('config/index.js'), /Project ID is not defined/);
});

test('receipt checks clean up pending notifications on a reverted transaction', async t => {
  const notifications = [];
  const { waitForReceipt, hydrateNames, getWrapperStatus } = createLoader({
    '@linagee/lnr-ethers-react': { lnr: { utils: {
      bytes32ToDomain: () => 'linagee.og',
      isValidDomain: () => [true],
      isNormalizedBytes: () => true,
    } } },
    'react-hot-toast': { toast: {
      loading: () => 'pending-1',
      dismiss: id => notifications.push(id),
    } },
    '@/utils/lnrethers': class Registrar {
      linageeContract = { owner: async () => owner };
      static WRAPPER_ADDRESS = '0x2222222222222222222222222222222222222222';
    },
  })('utils/nameUtils.js');
  await assert.rejects(waitForReceipt({ wait: async () => ({ status: 0 }) }), /Transaction failed/);
  assert.deepEqual(notifications, ['pending-1']);

  assert.deepEqual(hydrateNames(), []);
  const domainBytecode = ethers.utils.formatBytes32String('linagee');
  const names = hydrateNames([null, { domainBytecode }, { domainBytecode }]);
  assert.equal(names.length, 1);
  assert.equal(names[0].domainUtf8, 'linagee');
  assert.equal(await getWrapperStatus({}, domainBytecode, '0x3333333333333333333333333333333333333333'), null);
});
