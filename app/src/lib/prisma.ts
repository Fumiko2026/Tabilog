import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// 開発中はファイルを保存するたびにモジュールが読み直される。
// そのたびにDB接続が増えないよう、1つだけ作って使い回す。
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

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
  const client = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  globalForPrisma.prisma = client;
  return client;
}
