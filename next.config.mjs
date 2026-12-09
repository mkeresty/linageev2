import { createRequire } from 'node:module';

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
    //   async redirects() {
    //     return [
    //         {
    //             source: '/mint',
    //             destination: '/comingsoon',
    //             permanent: true,
    //         },
    //     ]
    // },
};

export default nextConfig;
