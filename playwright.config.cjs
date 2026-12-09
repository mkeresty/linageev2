const { defineConfig } = require('@playwright/test');

const baseURL = 'http://localhost:3821';
const upstream = 'http://127.0.0.1:3822';

module.exports = defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.cjs',
  workers: Number(process.env.LINAGEE_PLAYWRIGHT_WORKERS || 1),
  timeout: 60_000,
  expect: { timeout: 12_000 },
  use: { baseURL },
  webServer: [
    { command: 'node tests/upstream.cjs', url: upstream + '/health' },
    {
      command: 'npm run dev -- --port 3821',
      url: baseURL,
      timeout: 90_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
      env: {
        NEXT_TELEMETRY_DISABLED: '1',
        NEXT_PUBLIC_DISABLE_WALLETCONNECT: '1',
        SUBGRAPH_URL: upstream + '/graph',
        OPENSEA_SERVER_URL: upstream,
        BLOCKSCOUT_NFT_API_URL: upstream,
        OPENSEA_API_KEY: 'local-test-key',
        NEXT_PUBLIC_WALLETCONNECT_ID: '00000000000000000000000000000000',
      },
    },
  ],
});
