const { test, expect } = require('./coverage/fixture.cjs');
const { ethers } = require('ethers');
const LNR = require('../utils/lnrethers.js');

const owner = '0x1111111111111111111111111111111111111111';
const controller = '0x2222222222222222222222222222222222222222';
const zero = ethers.constants.AddressZero;
const realRpc = /^https:\/\/(ethereum-rpc\.publicnode\.com|eth\.drpc\.org)\//;
const bytes = name => ethers.utils.formatBytes32String(name);
const abi = new ethers.utils.Interface([
  'function owner(bytes32) view returns(address)',
  'function nameToId(bytes32) view returns(uint256)',
  'function ownerOf(uint256) view returns(address)',
  'function waitForWrap(bytes32) view returns(address)',
  'function primary(address) view returns(bytes32)',
  'function resolve(string) view returns(address)',
  'function controller(bytes32) view returns(address)',
  'function getTextRecord(bytes32,string) view returns(string)',
]);

async function setupRpc(page, options = {}) {
  await page.route(realRpc, async route => {
    const { id, method, params } = route.request().postDataJSON();
    const response = { jsonrpc: '2.0', id };
    if (method === 'eth_blockNumber') response.result = '0x100';
    else if (method === 'eth_chainId') response.result = '0x1';
    else if (method === 'eth_call' && !options.offline) {
      const call = abi.parseTransaction({ data: params[0].data });
      if (options.recordOffline && call.name === 'getTextRecord') {
        await route.fulfill({ json: { ...response, error: { code: -32000, message: 'Record provider unavailable' } } });
        return;
      }
      const interims = [bytes('wrapped-name'), bytes('wrapping-name'), bytes('unclaimed-wrapper')];
      const result = {
        owner: interims.includes(call.args[0]) ? LNR.WRAPPER_ADDRESS : owner,
        nameToId: call.args[0] === interims[0] ? '10995116277760123' : '0',
        ownerOf: owner,
        waitForWrap: call.args[0] === interims[2] ? zero : owner,
        primary: ethers.constants.HashZero,
        resolve: options.noResolution ? zero : owner,
        controller,
        getTextRecord: '',
      }[call.name];
      response.result = abi.encodeFunctionResult(call.name, [result]);
    } else response.error = { code: -32000, message: 'Provider unavailable' };
    await route.fulfill({ json: response });
  });
}

test('name detail distinguishes wrapped, wrapping-in-progress and non-normalized names', async ({ page }) => {
  await setupRpc(page);
  await page.goto('/name/' + bytes('wrapped-name'));
  await expect(page.getByText('Wrapped', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy tokenid' })).toHaveAttribute('title', '10995116277760123');
  await expect(page.getByRole('button', { name: 'Copy controller' })).toHaveAttribute('title', controller);

  await page.goto('/name/' + bytes('wrapping-name'));
  await expect(page.getByText('Wrapping in progress', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy tokenid' })).toHaveCount(0);

  await page.goto('/name/' + bytes('unclaimed-wrapper'));
  await expect(page.getByText('Wrapping in progress', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy owner' })).toHaveCount(0);

  await page.goto('/name/' + bytes('MixedCase'));
  await expect(page.getByText('Not Normalized', { exact: true })).toBeVisible();
  await expect(page.getByText('Primary set', { exact: true })).toBeVisible();
});

test('reservation surfaces a failed RPC lookup', async ({ page }) => {
  await setupRpc(page, { offline: true });
  await page.goto('/reserve');
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('valid-name');
  await page.getByRole('button', { name: 'Check availability' }).click();
  await expect(page.getByText('Could not check availability. Try again.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Register', exact: true })).toHaveCount(0);
});

test('name search retry recovers after a transient index failure', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/graph', route => {
    if (++requests > 1) return route.continue();
    return route.fulfill({ status: 502, json: { error: { message: 'Temporary index failure.' } } });
  });
  await page.goto('/names?search=linagee');
  await expect(page.getByRole('alert').filter({ hasText: 'Temporary index failure.' })).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Exact match', { exact: true })).toBeVisible();
  expect(requests).toBe(2);
});

test('profile distinguishes unresolved, empty and temporarily unavailable collections', async ({ page }) => {
  await setupRpc(page, { noResolution: true });
  await page.goto('/profile/unresolved.og');
  await expect(page.getByText('No address resolves from this name.')).toBeVisible();
  await page.goto('/profile/' + controller);
  await expect(page.getByText('No names found.')).toBeVisible();
  await page.getByRole('tab', { name: 'Nfts', exact: true }).click();
  await expect(page.getByText('NFT collection is temporarily unavailable.')).toBeVisible();
  await page.route('**/api/nfts', route => route.fulfill({ json: { results: { nfts: [], nextPage: null } } }));
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('No NFTs found.')).toBeVisible();
});

test('profile load-more preserves existing items during an outage and recovers on retry', async ({ page }) => {
  await setupRpc(page, { noResolution: true });
  let retry = false;
  let first = true;
  await page.route('**/api/nfts', route => {
    const body = route.request().postDataJSON();
    if (!body.cursor) {
      return route.fulfill({ json: { results: { nfts: [{ identifier: '1', name: 'First NFT', image_url: 'https://example.com/missing.svg' }], nextPage: 'more' } } });
    }
    if (first) {
      first = false;
      return route.fulfill({ status: 502, json: { error: { message: 'Temporary pagination failure.' } } });
    }
    retry = true;
    return route.fulfill({ json: { results: { nfts: [{ identifier: '2', name: 'Second NFT' }], nextPage: 'more' } } });
  });
  await page.route('https://example.com/missing.svg', route => route.fulfill({ status: 404 }));
  await page.goto('/profile/' + owner + '?mode=nfts');
  await expect(page.getByText('First NFT', { exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'thumbnail' })).toHaveAttribute('src', '/error.svg');
  const more = page.getByRole('button', { name: 'Load more NFTs' });
  await more.click();
  await expect(page.getByText('Temporary pagination failure.')).toBeVisible();
  await expect(page.getByText('First NFT', { exact: true })).toBeVisible();
  await more.click();
  await expect(page.getByText('Second NFT', { exact: true })).toBeVisible();
  await expect(more).toHaveCount(0);
  expect(retry).toBe(true);
});

test('empty record keys are disabled and missing records display an empty result', async ({ page }) => {
  await setupRpc(page, { noResolution: true });
  await page.goto('/name/' + bytes('linagee'));
  await page.getByRole('button', { name: 'Name actions' }).click();
  await page.getByRole('button', { name: 'Records', exact: true }).click();
  const read = page.getByRole('button', { name: 'Read record' });
  await expect(read).toBeDisabled();
  await page.getByLabel('Record key').fill('bio');
  await read.click();
  await expect(page.getByText('No record set.', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Record value')).toHaveValue('');
});

test('theme controls work in both directions and contact copy reports permission errors', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async () => { throw new Error('Clipboard permission denied'); } },
    });
  });
  await page.goto('/');
  const root = page.locator('html');
  const before = await root.getAttribute('class');
  await page.getByRole('button', { name: /Switch to .* theme/ }).click();
  await expect(root).not.toHaveAttribute('class', before);
  await page.getByRole('button', { name: /Switch to .* theme/ }).click();
  await expect(root).toHaveAttribute('class', before);
  await page.getByRole('button', { name: 'Copy contact email' }).click();
  await expect(page.getByText('Could not copy. Email linagee.vision@gmail.com.')).toBeVisible();
});

test('wallet-free records show an RPC error without offering write controls', async ({ page }) => {
  await setupRpc(page, { recordOffline: true });
  await page.goto('/name/' + bytes('linagee'));
  await page.getByRole('button', { name: 'Name actions' }).click();
  await page.getByRole('button', { name: 'Records', exact: true }).click();
  await page.getByLabel('Record key').fill('bio');
  await page.getByRole('button', { name: 'Read record' }).click();
  await expect(page.getByText('Could not read the record.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save record' })).toHaveCount(0);
});

test('Names opens before a query, dismisses autocomplete on Escape and can open name artwork', async ({ page }) => {
  await setupRpc(page);
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Names', exact: true }).click();
  await expect(page.getByText('Search for a name or wallet address.')).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Search' });
  await search.fill('app');
  const suggestions = page.getByRole('list', { name: 'Search suggestions' });
  await expect(suggestions).toBeVisible();
  await search.press('Escape');
  await expect(suggestions).toHaveCount(0);
  await search.fill('linagee');
  await search.press('Enter');
  await page.getByText('Exact match', { exact: true }).locator('..').locator('svg').first().click();
  await expect(page.getByRole('heading', { name: 'linagee', exact: true })).toBeVisible();
});

test('owner address can be copied from a name detail', async ({ page, context }) => {
  await setupRpc(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/name/' + bytes('linagee'));
  const copy = page.getByRole('button', { name: 'Copy owner', exact: true });
  await copy.click();
  await expect(page.getByRole('button', { name: 'Copied owner', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(owner);
  await expect(copy).toBeVisible();
});

test('historical artwork shows byte-decode errors without crashing and direct .og searches find exact names', async ({ page }) => {
  const malformed = '0xff' + '0'.repeat(62);
  await setupRpc(page);
  await page.goto('/name/' + malformed);
  await expect(page.getByRole('heading', { name: 'INVALID', exact: true })).toBeVisible();
  await expect(page.getByText('Not Normalized', { exact: true })).toBeVisible();
  await page.goto('/names?search=linagee.og');
  await expect(page.getByText('Exact match', { exact: true })).toBeVisible();
});

test('case and punctuation validation preserve the reservation artwork without enabling registration', async ({ page }) => {
  await page.goto('/reserve');
  const input = page.getByRole('textbox', { name: 'Name', exact: true });
  const availability = page.getByRole('button', { name: 'Check availability' });
  for (const unwanted of ['UPPERCASE', 'a&b', 'nested.name']) {
    await input.fill(unwanted);
    await expect(availability).toBeDisabled();
    await expect(page.getByText('Enter a normalized .og name of up to 32 UTF-8 bytes.')).toBeVisible();
  }
  await expect(page.getByText('nested.nam...', { exact: true })).toBeVisible();
  await input.fill('a&b');
  await expect(page.getByText('a&b', { exact: true })).toBeVisible();
});
