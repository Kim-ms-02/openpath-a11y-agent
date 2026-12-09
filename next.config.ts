import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Measurements run only against `next build` + `next start`; keep the dev overlay out of the page.
  devIndicators: false,
};

export default nextConfig;
