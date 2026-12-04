import { getPrisma } from "@/lib/prisma";

export type EngagementErrorCode = "NOT_FOUND" | "FORBIDDEN" | "INVALID_CURSOR";

/** いいね・コメントで起きる、想定内のエラー。code でAPI側がステータスを決める */
export class EngagementError extends Error {
  constructor(
    readonly code: EngagementErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "EngagementError";
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function assertPostExists(postId: string): Promise<void> {
  const post = UUID.test(postId)
    ? await getPrisma().post.findUnique({ where: { id: postId }, select: { id: true } })
    : null;
  if (!post) {
    throw new EngagementError("NOT_FOUND", "投稿が見つかりません");
  }
}

export type LikeState = { liked: boolean; likeCount: number };

/** いいねする。すでにいいね済みでも、成功として扱う(くり返しても同じ結果) */
export async function likePost(userId: string, postId: string): Promise<LikeState> {
  await assertPostExists(postId);
  const db = getPrisma();
  await db.like.upsert({
    where: { userId_postId: { userId, postId } },
    create: { userId, postId },
    update: {},
  });
  return { liked: true, likeCount: await db.like.count({ where: { postId } }) };
}

/** いいねを取り消す。いいねしていなくても、成功として扱う */
export async function unlikePost(userId: string, postId: string): Promise<LikeState> {
  await assertPostExists(postId);
  const db = getPrisma();
  await db.like.deleteMany({ where: { userId, postId } });
  return { liked: false, likeCount: await db.like.count({ where: { postId } }) };
}

/** コメントに出してよい情報(メールなどは含めない) */
export type CommentView = {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; nickname: string; avatarKey: string | null };
};

const commentSelect = {
  id: true,
  body: true,
  createdAt: true,
  user: { select: { id: true, nickname: true, avatarKey: true } },
} as const;

type CommentRow = {
  id: string;
  body: string;
  createdAt: Date;
  user: { id: string; nickname: string; avatarKey: string | null };
};

function toView(row: CommentRow): CommentView {
  return { id: row.id, body: row.body, createdAt: row.createdAt.toISOString(), author: row.user };
}

/** コメントを書く(本文は、検証済みのものを渡す) */
export async function createComment(userId: string, postId: string, body: string): Promise<CommentView> {
  await assertPostExists(postId);
  const row = await getPrisma().comment.create({
    data: { userId, postId, body: body.trim() },
    select: commentSelect,
  });
  return toView(row);
}

function encodeCursor(row: { createdAt: Date; id: string }): string {
  return Buffer.from(`${row.createdAt.toISOString()}|${row.id}`).toString("base64url");
}

function decodeCursor(cursor: string): { createdAt: Date; id: string } {
  const [iso, id, ...rest] = Buffer.from(cursor, "base64url").toString("utf8").split("|");
  const createdAt = new Date(iso ?? "");
  if (rest.length > 0 || !id || !UUID.test(id) || Number.isNaN(createdAt.getTime())) {
    throw new EngagementError("INVALID_CURSOR", "続きの読み込みに失敗しました。ページを更新してください");
  }
  return { createdAt, id };
}

/** コメント一覧(古い順)。続きは cursor で読み込む */
export async function listComments(
  postId: string,
  query: { limit: number; cursor?: string },
): Promise<{ comments: CommentView[]; nextCursor: string | null }> {
  await assertPostExists(postId);
  const after = query.cursor ? decodeCursor(query.cursor) : null;
  const rows = await getPrisma().comment.findMany({
    where: {
      postId,
      ...(after && {
        OR: [{ createdAt: { gt: after.createdAt } }, { createdAt: after.createdAt, id: { gt: after.id } }],
      }),
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: query.limit + 1,
    select: commentSelect,
  });
  const page = rows.slice(0, query.limit);
  const last = page[page.length - 1];
  return {
    comments: page.map(toView),
    nextCursor: rows.length > query.limit && last ? encodeCursor(last) : null,
  };
}

/** コメントを削除する(書いた本人だけ) */
export async function deleteComment(userId: string, commentId: string): Promise<void> {
  const comment = UUID.test(commentId)
    ? await getPrisma().comment.findUnique({ where: { id: commentId }, select: { userId: true } })
    : null;
  if (!comment) {
    throw new EngagementError("NOT_FOUND", "コメントが見つかりません");
  }
  if (comment.userId !== userId) {
    throw new EngagementError("FORBIDDEN", "他の人のコメントは削除できません");
  }
  await getPrisma().comment.delete({ where: { id: commentId } });
}
