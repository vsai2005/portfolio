import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["three"],
  // The 3D scene is client-only; SSR covers the SEO text shell (see app/page.tsx).
};

export default nextConfig;
