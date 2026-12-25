import type { NextConfig } from 'next';
import createBundleAnalyzer from '@next/bundle-analyzer';

const backendOrigin = process.env.BACKEND_API_URL ?? 'http://localhost:3000';
const isProduction = process.env.NODE_ENV === 'production';

const withBundleAnalyzer = createBundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
});

function buildRemotePatterns(): NonNullable<NextConfig['images']>['remotePatterns'] {
  const patterns: NonNullable<NextConfig['images']>['remotePatterns'] = [];

  if (!isProduction) {
    patterns.push(
      { protocol: 'http', hostname: 'localhost', port: '9000', pathname: '/**' },
      { protocol: 'http', hostname: '127.0.0.1', port: '9000', pathname: '/**' }
    );
  }

  const cdnUrl = process.env.NEXT_PUBLIC_MEDIA_CDN_URL;
  if (cdnUrl) {
    try {
      const parsed = new URL(cdnUrl);
      patterns.push({
        protocol: parsed.protocol === 'http:' ? 'http' : 'https',
        hostname: parsed.hostname,
        ...(parsed.port ? { port: parsed.port } : {}),
        pathname: '/**',
      });
    } catch {
      // ignore malformed optional CDN URL here; validated in src/lib/env.ts
    }
  }

  return patterns;
}

const nextConfig: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: buildRemotePatterns(),
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'motion'],
    proxyClientMaxBodySize: '160mb',
  },
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${backendOrigin}/api/v1/:path*`,
      },
    ];
  },
};

export default withBundleAnalyzer(nextConfig);
