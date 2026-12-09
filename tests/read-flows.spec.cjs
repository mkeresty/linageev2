const { test, expect } = require('./coverage/fixture.cjs');
const { ethers } = require('ethers');

const address = '0x1111111111111111111111111111111111111111';
const bytes = ethers.utils.formatBytes32String('linagee');
const abi = new ethers.utils.Interface([
  'function owner(bytes32) view returns(address)',
  'function resolve(string) view returns(address)',
  'function primary(address) view returns(bytes32)',
  'function controller(bytes32) view returns(address)',
  'function getTextRecord(bytes32,string) view returns(string)',
]);

async function publicChain(page) {
  await page.route(/^https:\/\/(ethereum-rpc\.publicnode\.com|eth\.drpc\.org)\//, async route => {
    const { id, method, params } = route.request().postDataJSON();
    let result;
    if (method === 'eth_call') {
      const call = abi.parseTransaction({ data: params[0].data });
      const value = {
        owner: call.args[0] === bytes ? address : ethers.constants.AddressZero,
        resolve: address,
        primary: bytes,
        controller: ethers.constants.AddressZero,
        getTextRecord: 'Fixture record value',
      }[call.name];
      result = abi.encodeFunctionResult(call.name, [value]);
    } else if (method === 'eth_blockNumber') result = '0x200';
    else if (method === 'eth_chainId') result = '0x1';
    else throw new Error('Unexpected mock chain method: ' + method);
    await route.fulfill({ json: { jsonrpc: '2.0', id, result } });
  });
}

test('Graph API returns exact matches once and supports cursor, owner, empty, invalid and upstream error cases', async ({ request }) => {
  const post = data => request.post('/api/graph', { data });
  const first = await post({ field: 'domainUtf8', value: 'linagee', offset: 0, bytes });
  expect(first.status()).toBe(200);
  const page = await first.json();
  expect(page.results).toHaveLength(18);
  expect(page.results[0]).toMatchObject({ domainUtf8: 'linagee', exact: true });
  expect(page.results.filter(item => item.domainBytecode === bytes)).toHaveLength(1);
  expect(page.nextOffset).toBe(18);

  const next = await (await post({ field: 'domainUtf8', value: 'linagee', offset: page.nextOffset })).json();
  expect(next.results[0].registerIndex).toBe(19);
  expect(next.nextOffset).toBeNull();
  const lateExact = ethers.utils.formatBytes32String('late-exact');
  const lateFirst = await (await post({ field: 'domainUtf8', value: 'late-exact', bytes: lateExact })).json();
  expect(lateFirst.results[0]).toMatchObject({ domainUtf8: 'late-exact', exact: true });
  const lateNext = await (await post({ field: 'domainUtf8', value: 'late-exact', offset: lateFirst.nextOffset, bytes: lateExact })).json();
  expect(lateNext.results.some(result => result.domainBytecode === lateExact)).toBe(false);
  expect(lateNext.results).toHaveLength(2);
  const owner = await (await post({ field: 'owner', value: address })).json();
  expect(owner.results[0].owner.id).toBe(address);
  expect((await (await post({ field: 'domainUtf8', value: 'missing' })).json()).results).toEqual([]);
  expect((await post({ field: 'owner', value: 'invalid-address' })).status()).toBe(400);
  expect((await post({ field: 'domainUtf8', value: 'linagee', offset: -1 })).status()).toBe(400);
  for (const offset of [1.5, 2147483648, 'bad-offset', {}]) {
    expect((await post({ field: 'domainUtf8', value: 'linagee', offset })).status()).toBe(400);
  }
  expect((await post({ field: 'domainUtf8', value: ' ' })).status()).toBe(400);
  expect((await post({ field: 'domainUtf8', value: 'linagee', bytes: '0x1234' })).status()).toBe(400);
  expect((await request.post('/api/graph', { data: '{' })).status()).toBe(400);
  expect((await post({ field: 'domainUtf8', value: 'upstream-failure' })).status()).toBe(502);
});

test('NFT API maps and encodes its cursor and surfaces upstream errors', async ({ request }) => {
  const post = data => request.post('/api/nfts', { data });
  const first = await (await post({ field: 'owner', value: address })).json();
  expect(first.results.nfts[0].name).toBe('Fixture NFT 1');
  const second = await (await post({ field: 'owner', value: address, cursor: first.results.nextPage })).json();
  expect(second.results.nfts[0].name).toBe('Fixture NFT 2');
  expect(second.results.nextPage).toBeNull();
  const fallbackAddress = '0x3333333333333333333333333333333333333333';
  const fallback = await (await post({ field: 'owner', value: fallbackAddress })).json();
  expect(fallback.results.nfts[0].name).toBe('Fallback NFT 1');
  const fallbackNext = await (await post({ field: 'owner', value: fallbackAddress, cursor: fallback.results.nextPage })).json();
  expect(fallbackNext.results.nfts[0].name).toBe('Fallback NFT 2');
  expect(fallbackNext.results.nextPage).toBeNull();
  expect((await post({ field: 'owner', value: 'invalid' })).status()).toBe(400);
  expect((await post({ field: 'owner', value: address, cursor: 1 })).status()).toBe(400);
  expect((await post({ field: 'owner', value: address, cursor: 'blockscout:invalid' })).status()).toBe(400);
  expect((await post({ field: 'owner', value: address, cursor: 'blockscout:{}' })).status()).toBe(400);
  expect((await post({ field: 'owner', value: fallbackAddress, cursor: 'obsolete-open-sea-cursor' })).status()).toBe(502);
  expect((await post({ field: 'owner', value: '0x2222222222222222222222222222222222222222' })).status()).toBe(502);
});

test('the browser APIs reject malformed upstream responses and honor supported cursor formats', async ({ request }) => {
  for (const value of ['upstream-http-failure', 'upstream-missing-domains', 'upstream-invalid-domains']) {
    const response = await request.post('/api/graph', { data: { field: 'domainUtf8', value } });
    expect(response.status()).toBe(502);
    expect((await response.json()).error.message).toBe('Name index is temporarily unavailable.');
  }

  const address = digit => '0x' + digit.repeat(40);
  const nft = value => request.post('/api/nfts', { data: { field: 'owner', value } });
  const legacy = await (await nft(address('4'))).json();
  expect(legacy.results).toEqual({ nfts: [], nextPage: 'legacy-page' });

  const fallback = await (await nft(address('5'))).json();
  expect(fallback.results).toEqual({ nfts: [{ identifier: '7' }], nextPage: null });

  const noCursor = await (await nft(address('6'))).json();
  expect(noCursor.results).toEqual({ nfts: [], nextPage: null });
  expect((await nft(address('7'))).status()).toBe(502);
});

test('home search supports suggestions, names, exact matches, pagination and name details without a wallet', async ({ page }) => {
  await publicChain(page);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'wizard', exact: true })).toHaveAttribute('href', '/names?search=wizard');
  const search = page.getByRole('searchbox', { name: 'Search' });
  await search.fill('app');
  const suggestions = page.getByRole('list', { name: 'Search suggestions' });
  await suggestions.getByRole('button', { name: 'apply', exact: true }).click();
  await expect(search).toHaveValue('apply');
  await search.fill('linagee.og');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/names\?search=linagee$/);
  await expect(page.getByText('Exact match', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Open linagee19' })).toBeVisible({ timeout: 25_000 });
  await page.getByRole('button', { name: 'Previous', exact: true }).click();
  await page.getByRole('button', { name: 'Open linagee', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'linagee', exact: true })).toBeVisible();
  await expect(page.getByText('Unwrapped', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Name actions' }).click();
  const dialog = page.getByRole('dialog', { name: 'Name actions' });
  await expect(dialog.getByRole('button', { name: 'Transfer' })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Wrapping' })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Resolving' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Records' }).click();
  await dialog.getByLabel('Record key').fill('bio');
  await dialog.getByRole('button', { name: 'Read record' }).click();
  await expect(dialog.getByLabel('Record value')).toHaveValue('Fixture record value');
  await expect(dialog.getByRole('button', { name: 'Save record' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Close name actions' }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Name actions' })).toBeFocused();
});

test('wallet profile supports address search, name pagination, NFT flip and cursor pagination', async ({ page }) => {
  await publicChain(page);
  await page.route('https://example.com/fixture-metadata.json', route => route.fulfill({
    json: { attributes: [{ trait_type: 'Color', value: 'Purple' }] },
  }));
  await page.route('https://example.com/fixture-image.svg', route => route.fulfill({
    contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>',
  }));
  await page.goto('/');
  const search = page.getByRole('searchbox', { name: 'Search' });
  await search.fill(address);
  await search.press('Enter');
  await expect(page).toHaveURL(new RegExp('/profile/' + address));
  await expect(page.getByRole('heading', { name: 'linagee.og' })).toBeVisible();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Open linagee19' })).toBeVisible();
  await page.getByRole('tab', { name: 'Nfts', exact: true }).click();
  await page.getByRole('button', { name: 'Details for Fixture NFT 1' }).click();
  await expect(page.getByText('Purple', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Load more NFTs' }).click();
  await expect(page.getByText('Fixture NFT 2', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Load more NFTs' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'View Fixture NFT 1 on OpenSea' })).toHaveAttribute('href', /opensea.io/);
  await page.goto('/profile/linagee.og');
  await expect(page.getByRole('heading', { name: 'linagee.og' })).toBeVisible();
});

test('the keyless NFT fallback renders inline artwork and IPFS images across pages', async ({ page }) => {
  await publicChain(page);
  await page.route('https://ipfs.io/ipfs/bafyfixture/image.svg', route => route.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24"/></svg>',
  }));
  await page.goto('/profile/0x3333333333333333333333333333333333333333?mode=nfts');
  const art = page.getByRole('img', { name: 'thumbnail' });
  await expect(art.first()).toHaveAttribute('src', /^data:image\/svg\+xml,/);
  await expect.poll(() => art.first().evaluate(image => image.naturalWidth)).toBe(24);
  await page.getByRole('button', { name: 'Load more NFTs' }).click();
  await expect(art.nth(1)).toHaveAttribute('src', 'https://ipfs.io/ipfs/bafyfixture/image.svg');
  await expect.poll(() => art.nth(1).evaluate(image => image.naturalWidth)).toBe(24);
});

test('reservation lookup works disconnected and validates taken and invalid names', async ({ page }) => {
  await publicChain(page);
  await page.goto('/reserve');
  const name = page.getByRole('textbox', { name: 'Name', exact: true });
  const check = page.getByRole('button', { name: 'Check availability' });
  await expect(check).toBeDisabled();
  await name.fill('linagee.og');
  await check.click();
  await expect(page.getByRole('status')).toContainText('Name is taken.');
  await name.fill('testavailable');
  await check.click();
  await expect(page.getByRole('status')).toContainText('Name is available.');
  await expect(page.getByRole('button', { name: 'Connect wallet to register' })).toBeVisible();
  await name.fill('é'.repeat(17));
  await expect(check).toBeDisabled();
  await expect(page.getByText(/Enter a normalized/)).toBeVisible();
});

test('empty, unavailable and invalid results have visible feedback', async ({ page }) => {
  await page.goto('/names?search=missing');
  await expect(page.getByText('No names found.')).toBeVisible();
  await page.goto('/names?search=upstream-failure');
  await expect(page.getByText('Name index is temporarily unavailable.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await publicChain(page);
  await page.goto('/name/invalid');
  await expect(page.getByText('Invalid name identifier.')).toBeVisible();
  await page.goto('/name/' + ethers.utils.formatBytes32String('unregistered'));
  await expect(page.getByText('This name is available to register.')).toBeVisible();
});

test('navigation, informational pages, clipboard and theme work on mobile', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  const root = page.locator('html');
  const theme = page.getByRole('button', { name: /Switch to .* theme/ });
  const before = await root.getAttribute('class');
  await theme.click();
  await expect(root).not.toHaveAttribute('class', before);
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Docs' }).click();
  await expect(page).toHaveURL(/\/docs$/);
  await expect(page.getByRole('heading', { name: 'Linagee documentation' })).toBeVisible();
  await page.getByRole('link', { name: 'Privacy Policy' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByText('Lineage.vision Privacy Policy', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Terms & Conditions' }).click();
  await expect(page).toHaveURL(/\/terms$/);
  await expect(page.getByRole('heading', { name: /Terms/i }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Copy contact email' }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('linagee.vision@gmail.com');
  await page.goto('/comingsoon');
  await expect(page.getByRole('heading', { level: 1, name: 'Coming soon' })).toBeVisible();
  await page.getByRole('link', { name: /Back to Homepage/i }).click();
  await expect(page).toHaveURL('/');
  await page.goto('/reserve');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Linagee', exact: true }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toHaveCount(0);
});
