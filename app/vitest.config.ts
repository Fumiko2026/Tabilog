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
    },
  },
});
