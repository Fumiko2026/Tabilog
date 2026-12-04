import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Dockerで動かすため、必要なファイルだけをまとめて出力する
  output: "standalone",
  partialPrefetching: true,
  poweredByHeader: false, // 「X-Powered-By: Next.js」を出さない(使っている技術を、むやみに教えない)
  async headers() {
    return [{ source: "/:path*", headers: buildSecurityHeaders({ production: process.env.NODE_ENV === "production" }) }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
