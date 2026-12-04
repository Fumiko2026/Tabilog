import { execFileSync } from "node:child_process";
import pg from "pg";
import { TEST_DB_NAME, assertTestDatabase, getTestDatabaseUrl } from "./test-db";

// テストの前に、一度だけ実行する: テスト用DBがなければ作り、最新のテーブルにそろえる
export default async function setup() {
  const testUrl = getTestDatabaseUrl();
  assertTestDatabase(testUrl);

  // DBを作るために、管理用のDB(postgres)につなぐ
  const adminUrl = new URL(testUrl);
  adminUrl.pathname = "/postgres";
  const admin = new pg.Client({ connectionString: adminUrl.toString() });

  try {
    await admin.connect();
  } catch {
    throw new Error(
      "テスト用にデータベースへ接続できません。`npm run db:up` でPostgreSQLを起動してください。",
    );
  }

  try {
    const found = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [TEST_DB_NAME]);
    if (found.rowCount === 0) {
      await admin.query(`CREATE DATABASE "${TEST_DB_NAME}"`); // 名前は定数なので安全
    }
  } finally {
    await admin.end();
  }

  // テーブルを最新にする(開発用のDBではなく、テスト用のDBに対して実行する)
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: testUrl },
    stdio: "pipe",
  });
}
