import { beforeEach, describe, expect, it } from "vitest";
import { POST as register } from "@/app/api/auth/register/route";
import { GET as profileRoute } from "@/app/api/users/[id]/route";
import { DELETE as unfollowRoute, PUT as followRoute } from "@/app/api/users/[id]/follow/route";
import { PATCH as updateMeRoute } from "@/app/api/users/me/route";
import { prisma, resetDatabase } from "../helpers/db";
import { call, parseSetCookies } from "./helpers";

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

beforeEach(async () => {
  await resetDatabase();
  hanako = await signUp("hanako");
  taro = await signUp("taro");
});

const getProfile = (id: string, session?: Session) =>
  call(profileRoute, { method: "GET", path: `/api/users/${id}`, params: { id }, cookies: session?.cookies });
const follow = (id: string, session?: Session, origin?: string) =>
  call(followRoute, { method: "PUT", path: `/api/users/${id}/follow`, params: { id }, cookies: session?.cookies, origin });
const unfollow = (id: string, session?: Session) =>
  call(unfollowRoute, { method: "DELETE", path: `/api/users/${id}/follow`, params: { id }, cookies: session?.cookies });
const updateMe = (body: unknown, session?: Session, origin?: string) =>
  call(updateMeRoute, { method: "PATCH", path: "/api/users/me", body, cookies: session?.cookies, origin });

describe("GET /api/users/[id]", () => {
  it("未ログインでも見られる。ない・形式の違うIDは404", async () => {
    const ok = await getProfile(hanako.id);
    expect(ok.status).toBe(200);
    expect((await ok.json()).profile).toMatchObject({ id: hanako.id, nickname: "hanako", followerCount: 0, followedByMe: false });
    expect(JSON.stringify(await getProfile(hanako.id).then((r) => r.json()))).not.toContain("@example.com");

    for (const id of ["3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d11", "not-a-uuid"]) {
      expect((await getProfile(id)).status).toBe(404);
    }
  });

  it("ログイン中なら、フォロー中かどうかが反映される", async () => {
    await follow(hanako.id, taro);
    expect((await (await getProfile(hanako.id, taro)).json()).profile.followedByMe).toBe(true);
    expect((await (await getProfile(hanako.id, taro)).json()).profile.followerCount).toBe(1);
  });
});

describe("PUT・DELETE /api/users/[id]/follow", () => {
  it("フォローして、やめられる(204)", async () => {
    expect((await follow(hanako.id, taro)).status).toBe(204);
    expect(await prisma.follow.count()).toBe(1);
    expect((await unfollow(hanako.id, taro)).status).toBe(204);
    expect(await prisma.follow.count()).toBe(0);
  });

  it("未ログインは401、Originが違えば403。何も変わらない", async () => {
    expect((await follow(hanako.id)).status).toBe(401);
    expect((await unfollow(hanako.id)).status).toBe(401);
    expect((await follow(hanako.id, taro, "https://evil.example.com")).status).toBe(403);
    expect(await prisma.follow.count()).toBe(0);
  });

  it("自分自身は400、存在しない相手は404", async () => {
    expect((await follow(taro.id, taro)).status).toBe(400);
    expect((await follow("3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d11", taro)).status).toBe(404);
  });
});

describe("PATCH /api/users/me", () => {
  it("自分のニックネーム・自己紹介を変えられる", async () => {
    const response = await updateMe({ nickname: "はなこ", bio: "京都が好き" }, hanako);
    expect(response.status).toBe(200);
    expect((await response.json()).user).toEqual({ id: hanako.id, nickname: "はなこ", bio: "京都が好き", avatarKey: null });
  });

  it("未ログインは401、Originが違えば403", async () => {
    expect((await updateMe({ bio: "x" })).status).toBe(401);
    expect((await updateMe({ bio: "x" }, hanako, "https://evil.example.com")).status).toBe(403);
  });

  it("入力が正しくなければ400(自己紹介31字、ニックネーム1字)", async () => {
    const bio = await updateMe({ bio: "あ".repeat(31) }, hanako);
    expect(bio.status).toBe(400);
    expect((await bio.json()).error.fields.bio).toBeTruthy();
    const nickname = await updateMe({ nickname: "あ" }, hanako);
    expect(nickname.status).toBe(400);
    expect((await nickname.json()).error.fields.nickname).toBeTruthy();
  });

  it("使われているニックネームは409", async () => {
    const response = await updateMe({ nickname: "taro" }, hanako);
    expect(response.status).toBe(409);
    expect((await response.json()).error.fields.nickname).toBeTruthy();
  });

  it("他人のIDやメールを送っても、無視する(自分のものだけが変わる)", async () => {
    await updateMe({ id: taro.id, email: "x@example.com", bio: "hello" }, hanako);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: taro.id } })).bio).toBeNull();
    expect((await prisma.user.findUniqueOrThrow({ where: { id: hanako.id } })).email).toBe("hanako@example.com");
  });
});
