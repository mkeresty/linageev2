const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const playwright = require('@playwright/test');

const directory = process.env.LINAGEE_COVERAGE_OUTPUT;
const test = directory ? playwright.test.extend({
  captureCoverage: [async ({ context }, use) => {
    await context.addInitScript(() => {
      addEventListener('pagehide', () => {
        const coverage = window.__coverage__;
        if (coverage) sessionStorage.setItem('linagee-coverage-' + Math.random(), JSON.stringify(coverage));
      });
    });
    await use();
    for (const page of context.pages()) {
      const snapshots = await page.evaluate(() => {
        const saved = Object.keys(sessionStorage)
          .filter(key => key.startsWith('linagee-coverage-'))
          .map(key => JSON.parse(sessionStorage.getItem(key)));
        if (window.__coverage__) saved.push(window.__coverage__);
        return saved;
      }).catch(() => []);
      for (const snapshot of snapshots) {
        fs.writeFileSync(path.join(directory, 'browser-' + randomUUID() + '.json'), JSON.stringify(snapshot));
      }
    }
  }, { auto: true }],
}) : playwright.test;

module.exports = { test, expect: playwright.expect };
