import { escapeLike } from "@/lib/like";
import { getPrisma } from "@/lib/prisma";

/** 検索結果に出してよいユーザー情報(メールやパスワードのハッシュは含めない) */
export type UserSummary = {
  id: string;
  nickname: string;
  bio: string | null;
  avatarKey: string | null;
};

const select = { id: true, nickname: true, bio: true, avatarKey: true } as const;
export const USER_SEARCH_LIMIT = 30;

/**
 * ニックネームで、ユーザーを探す(部分一致。大文字・小文字は区別しない)。
 * 前方一致(先頭が同じ)を先に、そのあとに、途中が一致するものを並べる。
 */
export async function searchUsers(q: string): Promise<UserSummary[]> {
  const escaped = escapeLike(q);
  const db = getPrisma();

  const prefix = await db.user.findMany({
    where: { nickname: { startsWith: escaped, mode: "insensitive" } },
    orderBy: { nickname: "asc" },
    take: USER_SEARCH_LIMIT,
    select,
  });
  if (prefix.length >= USER_SEARCH_LIMIT) {
    return prefix;
  }

  const rest = await db.user.findMany({
    where: {
      nickname: { contains: escaped, mode: "insensitive" },
      id: { notIn: prefix.map((user) => user.id) },
    },
    orderBy: { nickname: "asc" },
    take: USER_SEARCH_LIMIT - prefix.length,
    select,
  });
  return [...prefix, ...rest];
}
