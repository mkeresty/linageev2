const { test, expect } = require('./coverage/fixture.cjs');

test('desktop navigation is centered and mobile icon controls keep their accessible names', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/names');
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  const first = await nav.getByRole('link', { name: 'Names', exact: true }).boundingBox();
  const last = await nav.getByRole('link', { name: 'Docs', exact: true }).boundingBox();
  expect(Math.abs((first.x + last.x + last.width) / 2 - 720)).toBeLessThan(2);
  await expect(page.getByText('Search for a name or wallet address.')).toHaveCSS('font-size', '14px');
  await expect(page.getByRole('contentinfo')).toContainText(String(new Date().getUTCFullYear()));

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileNav = await nav.boundingBox();
  const breadcrumb = await page.getByRole('navigation', { name: 'Breadcrumb' }).boundingBox();
  expect(breadcrumb.y - mobileNav.y - mobileNav.height).toBeGreaterThanOrEqual(24);
  for (const name of [/Switch to .* theme/, 'Connect wallet', 'Menu']) {
    const button = nav.getByRole('button', { name });
    await expect(button.locator('svg')).toHaveCSS('width', '20px');
    await expect(button.locator('svg')).toHaveCSS('height', '20px');
  }
  const menu = nav.getByRole('button', { name: 'Menu', exact: true });
  await expect(menu).toHaveText('');
  await menu.click();
  await expect(nav.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Names' })).toBeFocused();
});

test('search uses a skeleton until results arrive and keeps its breadcrumb', async ({ page }) => {
  let release;
  const response = new Promise(resolve => { release = resolve; });
  await page.route('**/api/graph', async route => {
    await response;
    await route.fulfill({ json: { results: [], nextOffset: null } });
  });
  try {
    await page.goto('/names?search=linagee');
    const skeleton = page.getByRole('status', { name: 'Searching names' });
    await expect(skeleton).toBeVisible();
    await expect(skeleton).toHaveText('');
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('[aria-current=page]')).toHaveText('Names');
    release();
    await expect(page.getByText('No names found.')).toBeVisible();
    await expect(skeleton).toHaveCount(0);
  } finally {
    release();
  }
});

test('the reserve artwork is above the form and stays rounded with an empty input', async ({ page }) => {
  await page.goto('/reserve');
  const preview = page.locator('section > div:has(> svg)').first();
  const input = page.getByRole('textbox', { name: 'Name', exact: true });
  await expect(preview).toBeVisible();
  await expect(preview).toHaveCSS('overflow', 'hidden');
  await expect(preview).toHaveCSS('border-radius', '12px');
  const art = await preview.boundingBox();
  const field = await input.boundingBox();
  expect(art.y + art.height).toBeLessThan(field.y);
  await input.fill('sample');
  await expect(preview).toContainText('sample');
  await input.fill('');
  await expect(preview).toContainText('Name');
});

test('the search dropdown touches the field and reduced motion keeps the same layout', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const field = page.getByRole('searchbox', { name: 'Search' });
  const form = page.locator('.search-field');
  const list = page.getByRole('list', { name: 'Search suggestions' });
  await field.fill('g');
  await expect(list).toBeVisible();
  await expect(list).toHaveCSS('opacity', '1');
  await expect(form).toHaveCSS('border-bottom-left-radius', '0px');
  await expect(form).toHaveCSS('border-bottom-right-radius', '0px');
  const top = await form.boundingBox();
  const bottom = await list.boundingBox();
  expect(Math.abs(top.y + top.height - bottom.y)).toBeLessThan(0.5);
  expect(top.width).toBe(bottom.width);
  await field.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(form).toHaveCSS('border-bottom-left-radius', '12px');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toHaveCSS('opacity', '1');
});
