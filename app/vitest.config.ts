import "dotenv/config";
import path from "node:path";
import { defineConfig } from "vitest/config";
import { getTestDatabaseUrl } from "./tests/test-db";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "src/**/*.test.ts"],
    globalSetup: ["./tests/global-setup.ts"],
    // テストは、同じテスト用DBを使うので、ファイルは1つずつ順番に実行する
    fileParallelism: false,
    env: {
      DATABASE_URL: getTestDatabaseUrl(),
      LOG_LEVEL: "silent", // テストの出力が、ログで埋まらないように。ログのテストは、自分で設定する
      DATABASE_SSL_CA_PATH: "", // ローカル・CIのDBは、暗号化なしでつなぐ
      // テスト専用の署名鍵(本物の鍵ではない。アクセスとリフレッシュで別の鍵にする)
      JWT_ACCESS_SECRET: "test-only-access-secret-0123456789abcdef",
      JWT_REFRESH_SECRET: "test-only-refresh-secret-fedcba9876543210",
      // 写真の保存先: 署名の計算だけをテストする(通信はしない)ので、ダミーの値でよい
      S3_BUCKET: "test-bucket",
      S3_REGION: "ap-northeast-1",
      S3_ENDPOINT: "http://localhost:9000",
      S3_ACCESS_KEY_ID: "test-access-key",
      S3_SECRET_ACCESS_KEY: "test-secret-key-0123456789",
    },
  },
});
