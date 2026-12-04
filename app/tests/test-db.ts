// テスト用データベースの接続先を決める。
// 開発用のDB(tabilog)を、テストが消してしまわないよう、必ず別のDB(tabilog_test)を使う。

const FALLBACK_URL = "postgresql://tabilog:tabilog@localhost:5434/tabilog";

export const TEST_DB_NAME = "tabilog_test";

/** DATABASE_URL のDB名だけを tabilog_test に置き換えたURLを返す */
export function getTestDatabaseUrl(): string {
  const url = new URL(process.env.DATABASE_URL ?? FALLBACK_URL);
  url.pathname = `/${TEST_DB_NAME}`;
  url.search = ""; // ?schema=public などは、テストでは使わない
  return url.toString();
}

/** 念のための安全確認: テスト用以外のDBには、絶対に触らない */
export function assertTestDatabase(connectionString: string): void {
  const name = new URL(connectionString).pathname.slice(1);
  if (!name.endsWith("_test")) {
    throw new Error(`テストは、名前が _test で終わるDBだけに実行できます(今: ${name})`);
  }
}
