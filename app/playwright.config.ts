import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";
import { getTestDatabaseUrl } from "./tests/test-db";

// E2Eテスト: 本物のブラウザで、主要な流れを確認する。
// 本番と同じ「ビルドして起動」の状態で動かし、テスト専用のDB(tabilog_test)につなぐ。
const PORT = 3100;
const ORIGIN = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./tests/global-setup.ts", // テスト用DBを作り、最新のテーブルにそろえる(単体テストと同じ)
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: ORIGIN,
    locale: "ja-JP",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run build && npm run start -- -p " + PORT,
    url: ORIGIN,
    timeout: 300_000,
    reuseExistingServer: !process.env.CI,
    env: {
      DATABASE_URL: getTestDatabaseUrl(),
      DATABASE_SSL_CA_PATH: "",
      APP_ORIGIN: ORIGIN,
      LOG_LEVEL: "warn",
      // テスト専用の署名鍵(本物の鍵ではない)
      JWT_ACCESS_SECRET: "e2e-only-access-secret-0123456789abcdef",
      JWT_REFRESH_SECRET: "e2e-only-refresh-secret-fedcba9876543210",
    },
  },
});
