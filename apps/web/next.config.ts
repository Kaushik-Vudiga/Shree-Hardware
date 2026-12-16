import type { NextConfig } from 'next';
const config: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ['@shree/ui'],
  devIndicators: false,
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: 'http://127.0.0.1:4000/api/v1/:path*' }];
  },
};
export default config;
