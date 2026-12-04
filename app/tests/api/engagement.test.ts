import { beforeEach, describe, expect, it } from "vitest";
import { POST as register } from "@/app/api/auth/register/route";
import { POST as createPostRoute } from "@/app/api/posts/route";
import { GET as getPostRoute } from "@/app/api/posts/[id]/route";
import { DELETE as unlikeRoute, PUT as likeRoute } from "@/app/api/posts/[id]/like/route";
import { GET as listCommentsRoute, POST as createCommentRoute } from "@/app/api/posts/[id]/comments/route";
import { DELETE as deleteCommentRoute } from "@/app/api/comments/[id]/route";
import { prisma, resetDatabase } from "../helpers/db";
import { call, parseSetCookies } from "./helpers";

const MISSING = "3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d11";

async function signUp(nickname: string) {
  const response = await call(register, {
    path: "/api/auth/register",
    body: { email: `${nickname}@example.com`, password: "tabi2026go", nickname },
  });
  return { cookies: { access_token: parseSetCookies(response).access_token.value }, id: (await response.json()).user.id as string };
}
type Session = Awaited<ReturnType<typeof signUp>>;

let hanako: Session;
let taro: Session;
let postId: string;

beforeEach(async () => {
  await resetDatabase();
  hanako = await signUp("hanako");
  taro = await signUp("taro");
  const response = await call(createPostRoute, {
    path: "/api/posts",
    cookies: hanako.cookies,
    body: { startDate: "2026-11-01", endDate: "2026-11-01", placeName: "嵐山", prefectureId: 26, body: "よい" },
  });
  postId = (await response.json()).post.id;
});

const like = (id: string, session?: Session, origin?: string) =>
  call(likeRoute, { method: "PUT", path: `/api/posts/${id}/like`, params: { id }, cookies: session?.cookies, origin });
const unlike = (id: string, session?: Session) =>
  call(unlikeRoute, { method: "DELETE", path: `/api/posts/${id}/like`, params: { id }, cookies: session?.cookies });
const comment = (id: string, body: unknown, session?: Session, origin?: string) =>
  call(createCommentRoute, { path: `/api/posts/${id}/comments`, params: { id }, body, cookies: session?.cookies, origin });
const list = (id: string, query = "") =>
  call(listCommentsRoute, { method: "GET", path: `/api/posts/${id}/comments${query}`, params: { id } });
const remove = (id: string, session?: Session, origin?: string) =>
  call(deleteCommentRoute, { method: "DELETE", path: `/api/comments/${id}`, params: { id }, cookies: session?.cookies, origin });

describe("PUT・DELETE /api/posts/[id]/like", () => {
  it("いいねして、取り消せる。現在の状態と数を返す", async () => {
    const liked = await like(postId, taro);
    expect(liked.status).toBe(200);
    expect(await liked.json()).toEqual({ liked: true, likeCount: 1 });
    expect(await (await unlike(postId, taro)).json()).toEqual({ liked: false, likeCount: 0 });
  });

  it("投稿の取得に、いいね済みかが反映される", async () => {
    await like(postId, taro);
    const asTaro = await call(getPostRoute, { method: "GET", path: `/api/posts/${postId}`, params: { id: postId }, cookies: taro.cookies });
    expect((await asTaro.json()).post).toMatchObject({ likeCount: 1, likedByMe: true });
  });

  it("未ログインは401、Originが違えば403。いいねは付かない", async () => {
    expect((await like(postId)).status).toBe(401);
    expect((await unlike(postId)).status).toBe(401);
    expect((await like(postId, taro, "https://evil.example.com")).status).toBe(403);
    expect(await prisma.like.count()).toBe(0);
  });

  it("存在しない投稿は404", async () => {
    expect((await like(MISSING, taro)).status).toBe(404);
    expect((await unlike("not-a-uuid", taro)).status).toBe(404);
  });
});

describe("POST・GET /api/posts/[id]/comments", () => {
  it("コメントを書ける(201)。一覧は、未ログインでも見られる", async () => {
    const created = await comment(postId, { body: "行きたい!" }, taro);
    expect(created.status).toBe(201);
    expect((await created.json()).comment).toMatchObject({ body: "行きたい!", author: { id: taro.id, nickname: "taro" } });

    const listed = await list(postId);
    expect(listed.status).toBe(200);
    const body = await listed.json();
    expect(body.comments).toHaveLength(1);
    expect(body.nextCursor).toBeNull();
    expect(JSON.stringify(body)).not.toContain("@example.com");
  });

  it("書き込みは、未ログインは401、Originが違えば403", async () => {
    expect((await comment(postId, { body: "x" })).status).toBe(401);
    expect((await comment(postId, { body: "x" }, taro, "https://evil.example.com")).status).toBe(403);
    expect(await prisma.comment.count()).toBe(0);
  });

  it("入力が正しくなければ400(空、101字)", async () => {
    for (const body of [{ body: "" }, { body: "あ".repeat(101) }, {}]) {
      const response = await comment(postId, body, taro);
      expect(response.status, JSON.stringify(body).slice(0, 30)).toBe(400);
      expect((await response.json()).error.fields.body).toBeTruthy();
    }
  });

  it("存在しない投稿は404。一覧の条件が正しくなければ400", async () => {
    expect((await comment(MISSING, { body: "x" }, taro)).status).toBe(404);
    expect((await list(MISSING)).status).toBe(404);
    expect((await list(postId, "?limit=0")).status).toBe(400);
    expect((await list(postId, "?cursor=xxxx")).status).toBe(400);
  });

  it("書き手を、リクエストの内容で偽れない(userId を送っても無視する)", async () => {
    const created = await comment(postId, { body: "こんにちは", userId: hanako.id }, taro);
    expect((await created.json()).comment.author.id).toBe(taro.id);
  });
});

describe("DELETE /api/comments/[id]", () => {
  async function newComment() {
    return (await (await comment(postId, { body: "消す" }, taro)).json()).comment.id as string;
  }

  it("書いた本人は削除できる(204)", async () => {
    const id = await newComment();
    expect((await remove(id, taro)).status).toBe(204);
    expect(await prisma.comment.count()).toBe(0);
  });

  it("他人は403、未ログインは401、Originが違えば403、存在しなければ404。コメントは残る", async () => {
    const id = await newComment();
    expect((await remove(id, hanako)).status).toBe(403);
    expect((await remove(id)).status).toBe(401);
    expect((await remove(id, taro, "https://evil.example.com")).status).toBe(403);
    expect((await remove(MISSING, taro)).status).toBe(404);
    expect(await prisma.comment.count()).toBe(1);
  });
});
