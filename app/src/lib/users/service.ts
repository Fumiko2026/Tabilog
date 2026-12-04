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

export type UserErrorCode = "NOT_FOUND" | "NICKNAME_TAKEN" | "CANNOT_FOLLOW_SELF";

/** ユーザー・フォローで起きる、想定内のエラー。code でAPI側がステータスを決める */
export class UserError extends Error {
  constructor(
    readonly code: UserErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "UserError";
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Profile = UserSummary & {
  postCount: number;
  followingCount: number; // この人がフォローしている人数
  followerCount: number; // この人をフォローしている人数
  followedByMe: boolean;
};

/** プロフィール。viewerId(見ている人)を渡すと、その人がフォロー中かどうかも返す */
export async function getProfile(id: string, viewerId?: string): Promise<Profile | null> {
  if (!UUID.test(id)) {
    return null;
  }
  const row = await getPrisma().user.findUnique({
    where: { id },
    select: {
      ...select,
      _count: { select: { posts: true, following: true, followers: true } },
      followers: viewerId ? { where: { followerId: viewerId }, select: { followerId: true } } : false,
    },
  });
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    nickname: row.nickname,
    bio: row.bio,
    avatarKey: row.avatarKey,
    postCount: row._count.posts,
    followingCount: row._count.following,
    followerCount: row._count.followers,
    followedByMe: Array.isArray(row.followers) && row.followers.length > 0,
  };
}

/** 自分のプロフィールを変更する。渡した項目だけが変わる(bio に null を渡すと、自己紹介を消す) */
export async function updateProfile(
  userId: string,
  input: { nickname?: string; bio?: string | null },
): Promise<UserSummary> {
  const db = getPrisma();
  if (input.nickname !== undefined) {
    const taken = await db.user.findFirst({
      where: { nickname: input.nickname, id: { not: userId } },
      select: { id: true },
    });
    if (taken) {
      throw new UserError("NICKNAME_TAKEN", "このニックネームは、すでに使われています");
    }
  }
  try {
    return await db.user.update({
      where: { id: userId },
      data: { nickname: input.nickname, bio: input.bio },
      select,
    });
  } catch (error) {
    // 同時に別の人が同じニックネームにして、確認をすり抜けた場合も、同じエラーにする
    if ((error as { code?: string }).code === "P2002") {
      throw new UserError("NICKNAME_TAKEN", "このニックネームは、すでに使われています");
    }
    throw error;
  }
}

/** フォローする。すでにフォロー中でも、成功として扱う(くり返しても同じ結果) */
export async function follow(followerId: string, followeeId: string): Promise<void> {
  if (followerId === followeeId) {
    throw new UserError("CANNOT_FOLLOW_SELF", "自分自身はフォローできません");
  }
  const exists = UUID.test(followeeId)
    ? await getPrisma().user.findUnique({ where: { id: followeeId }, select: { id: true } })
    : null;
  if (!exists) {
    throw new UserError("NOT_FOUND", "ユーザーが見つかりません");
  }
  await getPrisma().follow.upsert({
    where: { followerId_followeeId: { followerId, followeeId } },
    create: { followerId, followeeId },
    update: {},
  });
}

/** フォローをやめる。フォローしていなくても、成功として扱う */
export async function unfollow(followerId: string, followeeId: string): Promise<void> {
  if (!UUID.test(followeeId)) {
    return;
  }
  await getPrisma().follow.deleteMany({ where: { followerId, followeeId } });
}
