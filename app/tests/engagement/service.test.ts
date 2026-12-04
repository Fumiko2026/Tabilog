import { beforeEach, describe, expect, it } from "vitest";
import { registerUser } from "@/lib/auth/service";
import {
  EngagementError,
  createComment,
  deleteComment,
  likePost,
  listComments,
  unlikePost,
} from "@/lib/engagement/service";
import { createPost, getPost } from "@/lib/posts/service";
import { prisma, resetDatabase } from "../helpers/db";

const MISSING = "3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d11";

async function signUp(nickname: string) {
  return (await registerUser({ email: `${nickname}@example.com`, password: "tabi2026go", nickname })).user.id;
}

async function expectError(promise: Promise<unknown>, code: string) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(EngagementError);
  expect((error as EngagementError).code).toBe(code);
}

let hanako: string;
let taro: string;
let postId: string;

beforeEach(async () => {
  await resetDatabase();
  hanako = await signUp("hanako");
  taro = await signUp("taro");
  postId = (
    await createPost(hanako, { startDate: "2026-11-01", endDate: "2026-11-01", placeName: "嵐山", prefectureId: 26, body: "よい" })
  ).id;
});

describe("いいね", () => {
  it("いいねすると、数が増え、その人は「いいね済み」になる", async () => {
    expect(await likePost(taro, postId)).toEqual({ liked: true, likeCount: 1 });
    expect(await getPost(postId, taro)).toMatchObject({ likeCount: 1, likedByMe: true });
    expect(await getPost(postId, hanako)).toMatchObject({ likeCount: 1, likedByMe: false });
  });

  it("くり返しいいねしても、1回分のまま", async () => {
    await likePost(taro, postId);
    expect(await likePost(taro, postId)).toEqual({ liked: true, likeCount: 1 });
    expect(await prisma.like.count()).toBe(1);
  });

  it("自分の投稿にもいいねできる。人ごとに数える", async () => {
    await likePost(hanako, postId);
    expect(await likePost(taro, postId)).toEqual({ liked: true, likeCount: 2 });
  });

  it("取り消せる。くり返しても、エラーにならない", async () => {
    await likePost(taro, postId);
    expect(await unlikePost(taro, postId)).toEqual({ liked: false, likeCount: 0 });
    expect(await unlikePost(taro, postId)).toEqual({ liked: false, likeCount: 0 });
  });

  it("他の人のいいねは、取り消されない", async () => {
    await likePost(hanako, postId);
    await likePost(taro, postId);
    expect(await unlikePost(taro, postId)).toEqual({ liked: false, likeCount: 1 });
  });

  it("存在しない投稿は NOT_FOUND", async () => {
    await expectError(likePost(taro, MISSING), "NOT_FOUND");
    await expectError(likePost(taro, "not-a-uuid"), "NOT_FOUND");
    await expectError(unlikePost(taro, MISSING), "NOT_FOUND");
  });
});

describe("コメントを書く", () => {
  it("コメントを返す(投稿者の公開情報つき。メールなどは含めない)", async () => {
    const comment = await createComment(taro, postId, "  行ってみたい!  ");
    expect(comment).toEqual({
      id: expect.any(String),
      body: "行ってみたい!",
      createdAt: expect.any(String),
      author: { id: taro, nickname: "taro", avatarKey: null },
    });
    expect((await getPost(postId))?.commentCount).toBe(1);
  });

  it("存在しない投稿には書けない", async () => {
    await expectError(createComment(taro, MISSING, "こんにちは"), "NOT_FOUND");
    await expectError(createComment(taro, "not-a-uuid", "こんにちは"), "NOT_FOUND");
    expect(await prisma.comment.count()).toBe(0);
  });
});

describe("コメント一覧", () => {
  async function addAt(userId: string, body: string, minutesAgo: number) {
    const comment = await createComment(userId, postId, body);
    await prisma.comment.update({
      where: { id: comment.id },
      data: { createdAt: new Date(Date.now() - minutesAgo * 60_000) },
    });
    return comment.id;
  }

  it("古い順に返す", async () => {
    const latest = await addAt(taro, "3つめ", 1);
    const first = await addAt(hanako, "1つめ", 30);
    const second = await addAt(taro, "2つめ", 10);
    const { comments } = await listComments(postId, { limit: 20 });
    expect(comments.map((c) => c.id)).toEqual([first, second, latest]);
  });

  it("続きは、cursor で読み込む(重複も抜けもない)", async () => {
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) ids.push(await addAt(taro, `c${i}`, 50 - i * 10));

    const first = await listComments(postId, { limit: 2 });
    expect(first.comments.map((c) => c.id)).toEqual(ids.slice(0, 2));
    const second = await listComments(postId, { limit: 2, cursor: first.nextCursor! });
    expect(second.comments.map((c) => c.id)).toEqual(ids.slice(2, 4));
    const third = await listComments(postId, { limit: 2, cursor: second.nextCursor! });
    expect(third.comments.map((c) => c.id)).toEqual(ids.slice(4));
    expect(third.nextCursor).toBeNull();
  });

  it("同じ作成日時でも、抜けずに順番どおり読める", async () => {
    const same = new Date("2026-11-01T00:00:00Z");
    for (let i = 0; i < 4; i++) {
      const c = await createComment(taro, postId, `c${i}`);
      await prisma.comment.update({ where: { id: c.id }, data: { createdAt: same } });
    }
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await listComments(postId, { limit: 3, cursor });
      seen.push(...page.comments.map((c) => c.id));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    expect(new Set(seen).size).toBe(4);
  });

  it("別の投稿のコメントは含めない。不正な cursor は INVALID_CURSOR。存在しない投稿は NOT_FOUND", async () => {
    const other = (
      await createPost(taro, { startDate: "2026-11-01", endDate: "2026-11-01", placeName: "浅草", prefectureId: 13, body: "よい" })
    ).id;
    await createComment(taro, other, "別の投稿");
    expect((await listComments(postId, { limit: 20 })).comments).toEqual([]);
    await expectError(listComments(postId, { limit: 20, cursor: "xxxx" }), "INVALID_CURSOR");
    await expectError(listComments(MISSING, { limit: 20 }), "NOT_FOUND");
  });
});

describe("コメントの削除", () => {
  it("書いた本人は削除できる", async () => {
    const comment = await createComment(taro, postId, "消します");
    await deleteComment(taro, comment.id);
    expect(await prisma.comment.count()).toBe(0);
  });

  it("他の人のコメントは削除できない(投稿者でも)。コメントは残る", async () => {
    const comment = await createComment(taro, postId, "残ります");
    await expectError(deleteComment(hanako, comment.id), "FORBIDDEN");
    expect(await prisma.comment.count()).toBe(1);
  });

  it("存在しないコメントは NOT_FOUND", async () => {
    await expectError(deleteComment(taro, MISSING), "NOT_FOUND");
    await expectError(deleteComment(taro, "not-a-uuid"), "NOT_FOUND");
  });
});
