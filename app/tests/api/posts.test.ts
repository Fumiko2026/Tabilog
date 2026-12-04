import { beforeEach, describe, expect, it } from "vitest";
import { POST as register } from "@/app/api/auth/register/route";
import { GET as listRoute, POST as createRoute } from "@/app/api/posts/route";
import { DELETE as removeRoute, GET as getRoute, PATCH as patchRoute } from "@/app/api/posts/[id]/route";
import { GET as regionsRoute } from "@/app/api/regions/route";
import { prisma, resetDatabase } from "../helpers/db";
import { call, parseSetCookies } from "./helpers";

const valid = {
  startDate: "2026-11-01",
  endDate: "2026-11-03",
  placeName: "嵐山の竹林",
  prefectureId: 26,
  body: "朝いちばんが静かでおすすめです。",
};

async function signUp(nickname: string) {
  const response = await call(register, {
    path: "/api/auth/register",
    body: { email: `${nickname}@example.com`, password: "tabi2026go", nickname },
  });
  const cookies = parseSetCookies(response);
  return { cookies: { access_token: cookies.access_token.value }, id: (await response.json()).user.id as string };
}

type Session = Awaited<ReturnType<typeof signUp>>;
let hanako: Session;
let taro: Session;

const create = (session: Session | null, body: unknown = valid) =>
  call(createRoute, { path: "/api/posts", body, cookies: session?.cookies });

beforeEach(async () => {
  await resetDatabase();
  hanako = await signUp("hanako");
  taro = await signUp("taro");
});

describe("POST /api/posts", () => {
  it("ログインしていれば、201で投稿を返す", async () => {
    const response = await create(hanako);
    expect(response.status).toBe(201);
    const { post } = await response.json();
    expect(post).toMatchObject({ placeName: "嵐山の竹林", author: { id: hanako.id }, prefecture: { name: "京都府" } });
  });

  it("未ログインは401", async () => {
    const response = await create(null);
    expect(response.status).toBe(401);
    expect(await prisma.post.count()).toBe(0);
  });

  it("壊れたトークンも401", async () => {
    const response = await call(createRoute, { path: "/api/posts", body: valid, cookies: { access_token: "xxx" } });
    expect(response.status).toBe(401);
  });

  it("Originが違えば403(CSRF対策)。投稿は作られない", async () => {
    const response = await call(createRoute, {
      path: "/api/posts",
      body: valid,
      cookies: hanako.cookies,
      origin: "https://evil.example.com",
    });
    expect(response.status).toBe(403);
    expect(await prisma.post.count()).toBe(0);
  });

  it("入力が正しくなければ400で、どの項目かを返す", async () => {
    const response = await create(hanako, { ...valid, body: "あ".repeat(101), endDate: "2026-10-01" });
    expect(response.status).toBe(400);
    const { error } = await response.json();
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(Object.keys(error.fields).sort()).toEqual(["body", "endDate"]);
  });

  it("存在しない都道府県は400", async () => {
    const response = await create(hanako, { ...valid, prefectureId: 48 });
    expect(response.status).toBe(400);
  });

  it("投稿者を、リクエストの内容で偽れない(userId を送っても無視する)", async () => {
    const response = await create(hanako, { ...valid, userId: taro.id });
    expect((await response.json()).post.author.id).toBe(hanako.id);
  });
});

describe("GET /api/posts", () => {
  it("未ログインでも、全体の一覧が見られる", async () => {
    await create(hanako);
    const response = await call(listRoute, { method: "GET", path: "/api/posts" });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.posts).toHaveLength(1);
    expect(body.nextCursor).toBeNull();
  });

  it("絞り込みと件数の指定が使える", async () => {
    await create(hanako);
    await create(taro, { ...valid, prefectureId: 13, placeName: "浅草" });
    const response = await call(listRoute, { method: "GET", path: "/api/posts?region=3&limit=5&q=%E6%B5%85" });
    const { posts } = await response.json();
    expect(posts.map((p: { placeName: string }) => p.placeName)).toEqual(["浅草"]);
  });

  it("条件が正しくなければ400", async () => {
    for (const query of ["limit=0", "limit=100", "feed=x", "prefecture=99", "userId=abc", "cursor=xxxx"]) {
      const response = await call(listRoute, { method: "GET", path: `/api/posts?${query}` });
      expect(response.status, query).toBe(400);
    }
  });

  it("フォロー中の一覧は、ログインが必要(未ログインは401)", async () => {
    const response = await call(listRoute, { method: "GET", path: "/api/posts?feed=following" });
    expect(response.status).toBe(401);
  });

  it("フォロー中の一覧は、フォローした人の投稿だけ", async () => {
    await create(taro);
    await create(hanako);
    await prisma.follow.create({ data: { followerId: hanako.id, followeeId: taro.id } });
    const response = await call(listRoute, { method: "GET", path: "/api/posts?feed=following", cookies: hanako.cookies });
    const { posts } = await response.json();
    expect(posts).toHaveLength(1);
    expect(posts[0].author.id).toBe(taro.id);
  });

  it("自分がいいね済みかが、ログイン中の人にだけ反映される", async () => {
    const { post } = await (await create(taro)).json();
    await prisma.like.create({ data: { userId: hanako.id, postId: post.id } });
    const asHanako = await (await call(listRoute, { method: "GET", path: "/api/posts", cookies: hanako.cookies })).json();
    const anonymous = await (await call(listRoute, { method: "GET", path: "/api/posts" })).json();
    expect(asHanako.posts[0].likedByMe).toBe(true);
    expect(anonymous.posts[0].likedByMe).toBe(false);
  });
});

describe("/api/posts/[id]", () => {
  async function newPost(session: Session) {
    return (await (await create(session)).json()).post.id as string;
  }
  const idPath = (id: string) => `/api/posts/${id}`;

  it("GET: 未ログインでも見られる。ないものは404", async () => {
    const id = await newPost(hanako);
    const ok = await call(getRoute, { method: "GET", path: idPath(id), params: { id } });
    expect(ok.status).toBe(200);
    expect((await ok.json()).post.id).toBe(id);

    for (const missing of ["3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d11", "not-a-uuid"]) {
      const response = await call(getRoute, { method: "GET", path: idPath(missing), params: { id: missing } });
      expect(response.status).toBe(404);
    }
  });

  it("PATCH: 本人は編集できる", async () => {
    const id = await newPost(hanako);
    const response = await call(patchRoute, {
      method: "PATCH",
      path: idPath(id),
      params: { id },
      cookies: hanako.cookies,
      body: { ...valid, placeName: "渡月橋" },
    });
    expect(response.status).toBe(200);
    expect((await response.json()).post.placeName).toBe("渡月橋");
  });

  it("PATCH: 他人は403、未ログインは401。内容は変わらない", async () => {
    const id = await newPost(hanako);
    const body = { ...valid, placeName: "のっとり" };
    const other = await call(patchRoute, { method: "PATCH", path: idPath(id), params: { id }, cookies: taro.cookies, body });
    const anonymous = await call(patchRoute, { method: "PATCH", path: idPath(id), params: { id }, body });
    expect(other.status).toBe(403);
    expect(anonymous.status).toBe(401);
    expect((await prisma.post.findUniqueOrThrow({ where: { id } })).placeName).toBe("嵐山の竹林");
  });

  it("PATCH: 入力が正しくなければ400、ないものは404、Originが違えば403", async () => {
    const id = await newPost(hanako);
    const bad = await call(patchRoute, { method: "PATCH", path: idPath(id), params: { id }, cookies: hanako.cookies, body: { ...valid, body: "" } });
    expect(bad.status).toBe(400);
    const missing = "3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d11";
    const notFound = await call(patchRoute, { method: "PATCH", path: idPath(missing), params: { id: missing }, cookies: hanako.cookies, body: valid });
    expect(notFound.status).toBe(404);
    const csrf = await call(patchRoute, { method: "PATCH", path: idPath(id), params: { id }, cookies: hanako.cookies, body: valid, origin: "https://evil.example.com" });
    expect(csrf.status).toBe(403);
  });

  it("DELETE: 本人は削除できる(204)", async () => {
    const id = await newPost(hanako);
    const response = await call(removeRoute, { method: "DELETE", path: idPath(id), params: { id }, cookies: hanako.cookies });
    expect(response.status).toBe(204);
    expect(await prisma.post.count()).toBe(0);
  });

  it("DELETE: 他人は403、未ログインは401、Originが違えば403。投稿は残る", async () => {
    const id = await newPost(hanako);
    const other = await call(removeRoute, { method: "DELETE", path: idPath(id), params: { id }, cookies: taro.cookies });
    const anonymous = await call(removeRoute, { method: "DELETE", path: idPath(id), params: { id } });
    const csrf = await call(removeRoute, { method: "DELETE", path: idPath(id), params: { id }, cookies: hanako.cookies, origin: "https://evil.example.com" });
    expect([other.status, anonymous.status, csrf.status]).toEqual([403, 401, 403]);
    expect(await prisma.post.count()).toBe(1);
  });
});

describe("GET /api/regions", () => {
  it("8つの地方と、その都道府県(全47)を返す", async () => {
    const response = await call(regionsRoute, { method: "GET", path: "/api/regions" });
    expect(response.status).toBe(200);
    const { regions } = await response.json();
    expect(regions).toHaveLength(8);
    expect(regions[2]).toMatchObject({ id: 3, name: "関東" });
    expect(regions[2].prefectures).toContainEqual({ id: 13, name: "東京都" });
    expect(regions.flatMap((r: { prefectures: unknown[] }) => r.prefectures)).toHaveLength(47);
  });
});
