import type { NextConfig } from 'next';
const demo =
  process.env.NODE_ENV === 'development' &&
  process.env.SHREE_DEMO_WEB === 'isolated' &&
  process.env.SHREE_DEMO === 'local-only';
const config: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ['@shree/ui'],
  devIndicators: false,
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: demo
          ? 'http://127.0.0.1:4100/api/v1/:path*'
          : 'http://127.0.0.1:4000/api/v1/:path*',
      },
    ];
  },
};
export default config;
