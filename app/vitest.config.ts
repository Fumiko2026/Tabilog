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
      DATABASE_SSL_CA_PATH: "", // ローカル・CIのDBは、暗号化なしでつなぐ
      // テスト専用の署名鍵(本物の鍵ではない。アクセスとリフレッシュで別の鍵にする)
      JWT_ACCESS_SECRET: "test-only-access-secret-0123456789abcdef",
      JWT_REFRESH_SECRET: "test-only-refresh-secret-fedcba9876543210",
    },
  },
});
