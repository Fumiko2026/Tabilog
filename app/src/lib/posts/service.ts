import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/prisma";
import type { ListQuery } from "./validation";

export type PostErrorCode =
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "UNAUTHENTICATED"
  | "INVALID_PREFECTURE"
  | "INVALID_CURSOR";

/** 投稿で起きる、想定内のエラー。code でAPI側がステータスを決める */
export class PostError extends Error {
  constructor(
    readonly code: PostErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "PostError";
  }
}

/** 投稿の入力(検証済みの値) */
export type PostInput = {
  startDate: string; // "2026-11-01"
  endDate: string;
  placeName: string;
  prefectureId: number;
  body: string;
};

/** 画面に返す投稿(メールなどの秘密情報は含めない) */
export type PostView = {
  id: string;
  startDate: string;
  endDate: string;
  placeName: string;
  body: string;
  prefecture: { id: number; name: string; regionId: number; regionName: string };
  author: { id: string; nickname: string; avatarKey: string | null };
  media: { id: string; kind: "photo" | "video"; storageKey: string; sortOrder: number }[];
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  createdAt: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** LIKE検索で特別な意味を持つ文字(% _ \)を、ふつうの文字として探せるようにする */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`);

const toDate = (value: string) => new Date(`${value}T00:00:00Z`);
const fromDate = (value: Date) => value.toISOString().slice(0, 10);

function postSelect(viewerId?: string) {
  return {
    id: true,
    startDate: true,
    endDate: true,
    placeName: true,
    body: true,
    createdAt: true,
    prefecture: { select: { id: true, name: true, region: { select: { id: true, name: true } } } },
    user: { select: { id: true, nickname: true, avatarKey: true } },
    media: { select: { id: true, kind: true, storageKey: true, sortOrder: true }, orderBy: { sortOrder: "asc" } },
    _count: { select: { likes: true, comments: true } },
    // 自分がいいね済みか(ログインしていなければ調べない)
    likes: viewerId ? { where: { userId: viewerId }, select: { userId: true } } : false,
  } satisfies Prisma.PostSelect;
}

type PostRow = Prisma.PostGetPayload<{ select: ReturnType<typeof postSelect> }>;

function toView(row: PostRow): PostView {
  return {
    id: row.id,
    startDate: fromDate(row.startDate),
    endDate: fromDate(row.endDate),
    placeName: row.placeName,
    body: row.body,
    prefecture: {
      id: row.prefecture.id,
      name: row.prefecture.name,
      regionId: row.prefecture.region.id,
      regionName: row.prefecture.region.name,
    },
    author: row.user,
    media: row.media,
    likeCount: row._count.likes,
    commentCount: row._count.comments,
    likedByMe: Array.isArray(row.likes) && row.likes.length > 0,
    createdAt: row.createdAt.toISOString(),
  };
}

async function assertPrefecture(prefectureId: number): Promise<void> {
  const found = await getPrisma().prefecture.findUnique({ where: { id: prefectureId }, select: { id: true } });
  if (!found) {
    throw new PostError("INVALID_PREFECTURE", "都道府県が正しくありません");
  }
}

export async function createPost(userId: string, input: PostInput): Promise<PostView> {
  await assertPrefecture(input.prefectureId);
  const row = await getPrisma().post.create({
    data: {
      userId,
      startDate: toDate(input.startDate),
      endDate: toDate(input.endDate),
      placeName: input.placeName,
      prefectureId: input.prefectureId,
      body: input.body,
      // 続きの読み込みの目印(cursor)がずれないよう、ミリ秒までの精度で保存する
      createdAt: new Date(),
    },
    select: postSelect(userId),
  });
  return toView(row);
}

export async function getPost(id: string, viewerId?: string): Promise<PostView | null> {
  if (!UUID.test(id)) {
    return null;
  }
  const row = await getPrisma().post.findUnique({ where: { id }, select: postSelect(viewerId) });
  return row ? toView(row) : null;
}

// 続きの読み込みの目印: 「最後に見た投稿の作成日時 と ID」。順番が決まるよう、IDも使う
function encodeCursor(row: { createdAt: Date; id: string }): string {
  return Buffer.from(`${row.createdAt.toISOString()}|${row.id}`).toString("base64url");
}

function decodeCursor(cursor: string): { createdAt: Date; id: string } {
  const [iso, id, ...rest] = Buffer.from(cursor, "base64url").toString("utf8").split("|");
  const createdAt = new Date(iso ?? "");
  if (rest.length > 0 || !id || !UUID.test(id) || Number.isNaN(createdAt.getTime())) {
    throw new PostError("INVALID_CURSOR", "続きの読み込み位置が正しくありません");
  }
  return { createdAt, id };
}

export async function listPosts(
  query: ListQuery,
  viewerId?: string,
): Promise<{ posts: PostView[]; nextCursor: string | null }> {
  if (query.feed === "following" && !viewerId) {
    throw new PostError("UNAUTHENTICATED", "ログインが必要です");
  }

  const conditions: Prisma.PostWhereInput[] = [];
  if (query.feed === "following") {
    conditions.push({ user: { followers: { some: { followerId: viewerId } } } });
  }
  if (query.prefecture) {
    conditions.push({ prefectureId: query.prefecture });
  }
  if (query.region) {
    conditions.push({ prefecture: { regionId: query.region } });
  }
  if (query.userId) {
    conditions.push({ userId: query.userId });
  }
  if (query.q) {
    const q = escapeLike(query.q);
    conditions.push({
      OR: [
        { placeName: { contains: q, mode: "insensitive" } },
        { body: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  if (query.cursor) {
    const { createdAt, id } = decodeCursor(query.cursor);
    conditions.push({ OR: [{ createdAt: { lt: createdAt } }, { createdAt, id: { lt: id } }] });
  }

  // 1件多く取って、「続きがあるか」を調べる
  const rows = await getPrisma().post.findMany({
    where: { AND: conditions },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: query.limit + 1,
    select: postSelect(viewerId),
  });
  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  return {
    posts: page.map(toView),
    nextCursor: rows.length > query.limit && last ? encodeCursor(last) : null,
  };
}

/** 本人の投稿か確認する。なければ NOT_FOUND、他人のものなら FORBIDDEN */
async function assertOwner(id: string, userId: string): Promise<void> {
  const post = UUID.test(id)
    ? await getPrisma().post.findUnique({ where: { id }, select: { userId: true } })
    : null;
  if (!post) {
    throw new PostError("NOT_FOUND", "投稿が見つかりません");
  }
  if (post.userId !== userId) {
    throw new PostError("FORBIDDEN", "この投稿は編集できません");
  }
}

export async function updatePost(id: string, userId: string, input: PostInput): Promise<PostView> {
  await assertOwner(id, userId);
  await assertPrefecture(input.prefectureId);
  const row = await getPrisma().post.update({
    where: { id },
    data: {
      startDate: toDate(input.startDate),
      endDate: toDate(input.endDate),
      placeName: input.placeName,
      prefectureId: input.prefectureId,
      body: input.body,
    },
    select: postSelect(userId),
  });
  return toView(row);
}

/** 投稿を削除する。S3のファイルを消せるよう、写真・動画の保存場所(キー)を返す */
export async function deletePost(id: string, userId: string): Promise<{ mediaKeys: string[] }> {
  await assertOwner(id, userId);
  const media = await getPrisma().postMedia.findMany({ where: { postId: id }, select: { storageKey: true } });
  await getPrisma().post.delete({ where: { id } });
  return { mediaKeys: media.map((m) => m.storageKey) };
}
