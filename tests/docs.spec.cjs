const { test, expect } = require('./coverage/fixture.cjs');

const articles = {
  'history': 'What is Linagee?',
  'manage-names': 'Register and manage names',
  'troubleshooting': 'Troubleshooting',
  'normalization': 'Name format and normalization',
  'contracts': 'Contracts and name records',
  'javascript': 'JavaScript SDK and React hooks',
  'etherweb': 'EtherWeb and on-chain sites',
  'app-and-data': 'App, APIs, and data sources',
  'subgraph': 'Linagee subgraph',
  'ecosystem': 'Ecosystem and source directory',
};

test('the documentation hub opens each guide with its title, contents, and navigation', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Docs' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Linagee documentation' })).toBeVisible();
  const main = page.getByRole('main');
  for (const title of Object.values(articles)) {
    await expect(main.getByRole('heading', { level: 3, name: title, exact: true })).toBeVisible();
  }

  const navigation = page.getByRole('navigation', { name: 'Documentation', exact: true });
  for (const [index, [slug, title]] of Object.entries(articles).entries()) {
    if (index === 0) await main.getByRole('heading', { level: 3, name: title, exact: true }).click();
    else await navigation.getByRole('link', { name: title, exact: true }).click();
    await expect(page).toHaveURL(new RegExp('/docs/' + slug + '$'), { timeout: 25_000 });
    await expect(main.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
    await expect(page).toHaveTitle(title + ' | Linagee Docs');
    await expect(navigation.getByRole('link', { name: title, exact: true })).toHaveAttribute('aria-current', 'page');

    const article = page.getByRole('article');
    await expect(article.getByRole('heading', { level: 2 }).first()).toBeVisible();
    for (const href of await article.locator('a[href^="/docs/"]').evaluateAll(links => links.map(link => link.getAttribute('href')))) {
      expect(Object.hasOwn(articles, href.split(/[#?]/)[0].split('/').at(-1))).toBe(true);
    }
  }

  await main.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Docs' }).click();
  await expect(page).toHaveURL(/\/docs$/);
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Docs' })).toHaveAttribute('href', '/docs');
});

test('documentation opens from the mobile menu and keeps code inside the article', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Docs' }).click();
  await page.getByRole('heading', { level: 3, name: articles.javascript }).click();
  await expect(page.getByRole('heading', { level: 1, name: articles.javascript })).toBeVisible();
  const article = page.getByRole('article');
  const code = article.locator('pre').first();
  await expect(code).toBeVisible();
  expect(await article.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  expect(await code.evaluate(element => getComputedStyle(element).overflowX)).toBe('auto');

  const table = article.getByRole('region', { name: 'Reference table' }).first();
  expect(await table.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);
  await table.focus();
  await expect(table).toBeFocused();
});

test('an unknown guide returns a 404', async ({ request }) => {
  const response = await request.get('/docs/missing-guide');
  expect(response.status()).toBe(404);
});

test('the former About URL redirects to the history guide', async ({ page, request }) => {
  const redirect = await request.get('/about', { maxRedirects: 0 });
  expect(redirect.status()).toBe(308);
  expect(redirect.headers().location).toBe('/docs/history');
  await page.goto('/about');
  await expect(page.getByRole('heading', { level: 1, name: 'What is Linagee?' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'About' })).toHaveCount(0);
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'About' })).toHaveCount(0);
});

test('links from the original site reach the corresponding v2 flows', async ({ request }) => {
  for (const [oldPath, destination] of [['/history', '/docs/history'], ['/transfer', '/names']]) {
    const response = await request.get(oldPath, { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(response.headers().location).toBe(destination);
  }
});
