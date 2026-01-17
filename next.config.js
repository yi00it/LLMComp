/** @type {import('next').NextConfig} */
const nextConfig = {
  // Ensure server-side only for API routes
  experimental: {
    serverActions: {
      bodySizeLimit: '1mb',
    },
  },
};

module.exports = nextConfig;
