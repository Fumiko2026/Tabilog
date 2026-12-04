import { getPrisma } from "@/lib/prisma";
import { assertTestDatabase } from "../test-db";

/**
 * テストのたびに、データを空にする。
 * users を消すと、そこにつながる投稿・いいね・コメント・フォロー・トークンも、すべて消える。
 * 地方・都道府県(固定データ)は、消さない。
 */
export async function resetDatabase(): Promise<void> {
  assertTestDatabase(process.env.DATABASE_URL ?? "");
  await getPrisma().$executeRawUnsafe("TRUNCATE TABLE users CASCADE");
}

export const prisma = getPrisma();
