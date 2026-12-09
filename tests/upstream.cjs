const { createServer } = require('node:http');
const { ethers } = require('ethers');

const owner = '0x1111111111111111111111111111111111111111';
const label = name => ethers.utils.formatBytes32String(name);
const makeName = (name, index) => ({
  domainUtf8: name,
  domainBytecode: label(name),
  owner: { id: owner },
  wrappedDomainOwner: { id: ethers.constants.AddressZero },
  wrap: false,
  registerIndex: index,
});
const domains = [
  makeName('linagee', 1),
  ...Array.from({ length: 20 }, (_, index) => makeName('linagee' + (index + 2), index + 2)),
  ...Array.from({ length: 20 }, (_, index) => ({ ...makeName('late-exact-' + index, index + 22), owner: { id: '0x9999999999999999999999999999999999999999' } })),
  { ...makeName('late-exact', 42), owner: { id: '0x9999999999999999999999999999999999999999' } },
];

function send(response, body, status = 200) {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
}

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1:3822');
  if (url.pathname === '/health') return send(response, { ok: true });
  if (url.pathname === '/graph') {
    let body = '';
    for await (const chunk of request) body += chunk;
    const { query, variables } = JSON.parse(body);
    if (variables.value === 'upstream-failure') return send(response, { errors: [{ message: 'Fixture outage' }] });
    if (variables.value === 'upstream-http-failure') return send(response, {}, 502);
    if (variables.value === 'upstream-missing-domains') return send(response, { data: {} });
    if (variables.value === 'upstream-invalid-domains') return send(response, { data: { domains: {} } });
    const results = query.includes('SearchBytes')
      ? domains.filter(item => item.domainBytecode === variables.bytes)
      : domains.filter(item => item.registerIndex > variables.offset &&
        (query.includes('SearchOwners')
          ? item.owner.id.toLowerCase() === variables.value.toLowerCase()
          : item.domainUtf8.toLowerCase().includes(variables.value.toLowerCase())));
    return send(response, { data: { domains: results.slice(0, 18) } });
  }
  if (url.pathname.endsWith('/nfts')) {
    if (request.headers['x-api-key'] !== 'local-test-key') return send(response, {}, 401);
    if (url.pathname.includes('22222222')) return send(response, {}, 503);
    if (url.pathname.includes('33333333')) return send(response, {}, 401);
    if (url.pathname.includes('44444444')) return send(response, { nfts: [], nextPage: 'legacy-page' });
    if (url.pathname.includes('55555555') || url.pathname.includes('77777777')) return send(response, { records: [] });
    if (url.pathname.includes('66666666')) return send(response, { nfts: [] });
    const cursor = url.searchParams.get('next');
    if (cursor && cursor !== 'page+2&more') return send(response, {}, 400);
    const identifier = cursor ? '2' : '1';
    const nft = {
      identifier,
      name: 'Fixture NFT ' + identifier,
      description: 'Fixture description',
      image_url: 'https://example.com/fixture-image.svg',
      metadata_url: 'https://example.com/fixture-metadata.json',
      opensea_url: 'https://opensea.io/assets/ethereum/example/' + identifier,
    };
    return send(response, { nfts: [nft], next: cursor ? null : 'page+2&more' });
  }
  if (url.pathname.endsWith('/nft')) {
    if (url.pathname.includes('55555555')) return send(response, {
      items: [{ id: '7', token: {}, metadata: null }], next_page_params: null,
    });
    if (url.pathname.includes('77777777')) return send(response, { invalid_items: [] });
    if (!url.pathname.includes('33333333')) return send(response, {}, 503);
    const cursor = url.searchParams.get('token_id');
    const identifier = cursor ? '2' : '1';
    return send(response, {
      items: [{ id: identifier, metadata: { name: 'Fallback NFT ' + identifier },
        image_url: cursor ? 'ipfs://bafyfixture/image.svg' : 'data:image/svg+xml,' +
          encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24" fill="rebeccapurple"/></svg>'),
        token: { address_hash: owner } }],
      next_page_params: cursor ? null : { token_type: 'ERC-721', token_contract_address_hash: owner, token_id: '1' },
    });
  }
  send(response, {}, 404);
}).listen(3822, '127.0.0.1');
