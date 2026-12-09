import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  logging: {
    fetches: {
      fullUrl: false,
    },
  },
  webpack: (config, { isServer }) => {
    config.module.rules.push({
      test: /\.md$/,
      include: [
        fileURLToPath(new URL('./content/docs/', import.meta.url)),
        fileURLToPath(new URL('./public/terms.md', import.meta.url)),
        fileURLToPath(new URL('./public/privacy.md', import.meta.url)),
      ],
      type: 'asset/source',
    });
    if (process.env.LINAGEE_COVERAGE_OUTPUT) {
      const { isFirstPartySource } = require('./tests/coverage/instrument.cjs');
      config.module.rules.push({
        enforce: 'pre',
        include: isFirstPartySource,
        use: [{ loader: require.resolve('./tests/coverage/loader.cjs'), options: { server: isServer } }],
      });
    }
    config.externals.push('pino-pretty', 'lokijs', 'encoding')
    return config
  },
    images: {
        remotePatterns: [
          {
            protocol: "https",
            hostname: "**",
          },
          
        ],
      },
  async redirects() {
    return [
      { source: '/about', destination: '/docs/history', permanent: true },
      { source: '/history', destination: '/docs/history', permanent: true },
      { source: '/transfer', destination: '/names', permanent: true },
    ];
  },
};

export default nextConfig;
