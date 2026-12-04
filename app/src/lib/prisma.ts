import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// 開発中はファイルを保存するたびにモジュールが読み直される。
// そのたびにDB接続が増えないよう、1つだけ作って使い回す。
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * DB接続の設定を作る。
 * DATABASE_SSL_CA_PATH(証明書ファイルの場所)があるときは、その証明書でDBの身元を
 * 検証しながら、暗号化して接続する(本番のRDS用)。ないとき(ローカル開発)は、暗号化なしで接続する。
 */
function createPoolConfig(connectionString: string) {
  const caPath = process.env.DATABASE_SSL_CA_PATH;
  if (!caPath) {
    return { connectionString };
  }

  // 接続URLの sslmode は、ライブラリによって意味が違うので外して、下のssl設定に一本化する
  const url = new URL(connectionString);
  url.searchParams.delete("sslmode");

  return {
    connectionString: url.toString(),
    ssl: {
      ca: readFileSync(caPath, "utf8"),
      rejectUnauthorized: true, // 証明書の検証は、必ず有効にする
    },
  };
}

/**
 * DBに接続するクライアントを返す。初めて呼ばれたときに作る。
 * (ビルド時にはDBの接続先がないので、読み込み時ではなく、使うときに作る)
 */
export function getPrisma(): PrismaClient {
  if (globalForPrisma.prisma) {
    return globalForPrisma.prisma;
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("環境変数 DATABASE_URL が設定されていません");
  }
  const client = new PrismaClient({
    adapter: new PrismaPg(createPoolConfig(connectionString)),
  });
  globalForPrisma.prisma = client;
  return client;
}
