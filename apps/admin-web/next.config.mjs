/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Optional override so a verification build can run beside a live `next dev`
  // without both writing to .next (e.g. NEXT_DIST_DIR=.next-verify).
  distDir: process.env.NEXT_DIST_DIR || '.next',
  transpilePackages: [
    '@soliton/shared-types',
    '@soliton/api-contract',
    '@soliton/design-tokens',
    '@soliton/mascot',
    '@soliton/ui',
    '@soliton/i18n',
  ],
};

export default nextConfig;
