import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/prisma";
import { MAX_PHOTO_BYTES, deleteObjects, getViewUrl, isPhotoKeyOf, statObject } from "@/lib/storage";
import type { ListQuery } from "./validation";

export type PostErrorCode =
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "UNAUTHENTICATED"
  | "INVALID_PREFECTURE"
  | "INVALID_CURSOR"
  | "INVALID_PHOTO";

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
  photoKeys?: string[]; // アップロード済みの写真のキー(最終的な並び)。編集で省略すると、写真は変えない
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
  media: { id: string; kind: "photo" | "video"; storageKey: string; sortOrder: number; url: string }[];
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

async function toView(row: PostRow): Promise<PostView> {
  const media = await Promise.all(row.media.map(async (item) => ({ ...item, url: await getViewUrl(item.storageKey) })));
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
    media,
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

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * 写真のキーを確認する。本人がアップロードした、実在する、条件に合う写真だけを通す。
 * attached: すでにこの投稿に付いている写真(確認をやり直さない)
 */
async function assertPhotos(userId: string, keys: string[], attached: Set<string> = new Set()): Promise<void> {
  const invalid = (message: string) => new PostError("INVALID_PHOTO", message);
  if (keys.length > 4) {
    throw invalid("写真は4枚までです");
  }
  if (new Set(keys).size !== keys.length) {
    throw invalid("同じ写真が重複しています");
  }
  if (!keys.every((key) => isPhotoKeyOf(userId, key))) {
    throw invalid("写真の指定が正しくありません");
  }
  const fresh = keys.filter((key) => !attached.has(key));
  if (fresh.length === 0) {
    return;
  }
  if ((await getPrisma().postMedia.count({ where: { storageKey: { in: fresh } } })) > 0) {
    throw invalid("すでに使われている写真です");
  }
  for (const key of fresh) {
    const stat = await statObject(key);
    if (!stat) {
      throw invalid("写真がアップロードされていません");
    }
    if (stat.size < 1 || stat.size > MAX_PHOTO_BYTES || !ALLOWED_TYPES.has(stat.contentType ?? "")) {
      throw invalid("写真の大きさまたは形式が正しくありません");
    }
  }
}

const mediaRows = (keys: string[]) =>
  keys.map((storageKey, sortOrder) => ({ kind: "photo" as const, storageKey, sortOrder }));

export async function createPost(userId: string, input: PostInput): Promise<PostView> {
  await assertPrefecture(input.prefectureId);
  const photoKeys = input.photoKeys ?? [];
  await assertPhotos(userId, photoKeys);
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
      media: { create: mediaRows(photoKeys) },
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
    posts: await Promise.all(page.map(toView)),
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

  const existing = (await getPrisma().postMedia.findMany({ where: { postId: id }, select: { storageKey: true } })).map(
    (item) => item.storageKey,
  );
  const { photoKeys } = input;
  if (photoKeys) {
    await assertPhotos(userId, photoKeys, new Set(existing));
  }

  const row = await getPrisma().$transaction(async (tx) => {
    if (photoKeys) {
      await tx.postMedia.deleteMany({ where: { postId: id } });
      await tx.postMedia.createMany({ data: mediaRows(photoKeys).map((item) => ({ ...item, postId: id })) });
    }
    return tx.post.update({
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
  });

  // 外した写真は、保存先からも消す(DBの更新が成功したあとで)
  if (photoKeys) {
    await deleteObjects(existing.filter((key) => !photoKeys.includes(key)));
  }
  return toView(row);
}

/** 投稿を削除する。S3のファイルを消せるよう、写真・動画の保存場所(キー)を返す */
export async function deletePost(id: string, userId: string): Promise<{ mediaKeys: string[] }> {
  await assertOwner(id, userId);
  const media = await getPrisma().postMedia.findMany({ where: { postId: id }, select: { storageKey: true } });
  await getPrisma().post.delete({ where: { id } });
  const mediaKeys = media.map((m) => m.storageKey);
  await deleteObjects(mediaKeys); // 失敗しても、投稿の削除は成功として扱う(ログだけ残る)
  return { mediaKeys };
}
