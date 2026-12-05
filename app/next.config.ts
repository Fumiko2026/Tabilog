import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./src/lib/security-headers";

// 同じWi-Fiのスマホで確認するときだけ、環境変数 DEV_LAN_HOST にこのPCのアドレスを入れて、開発サーバーを起動する
const lanHost = process.env.DEV_LAN_HOST || undefined;

const nextConfig: NextConfig = {
  devIndicators: false, // 開発中に出る「N」のバッジを出さない(スマホ確認・デモ動画の撮影で邪魔になる)
  allowedDevOrigins: lanHost ? [lanHost] : [],
  /* config options here */
  cacheComponents: true,
  // Dockerで動かすため、必要なファイルだけをまとめて出力する
  output: "standalone",
  partialPrefetching: true,
  poweredByHeader: false, // 「X-Powered-By: Next.js」を出さない(使っている技術を、むやみに教えない)
  async headers() {
    return [
      {
        source: "/:path*",
        headers: buildSecurityHeaders({ production: process.env.NODE_ENV === "production", lanHost }),
      },
    ];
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
