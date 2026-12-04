import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as register } from "@/app/api/auth/register/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as refresh } from "@/app/api/auth/refresh/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me } from "@/app/api/auth/me/route";
import { prisma, resetDatabase } from "../helpers/db";
import { ORIGIN, call, parseSetCookies, validUser } from "./helpers";

beforeEach(async () => {
  await resetDatabase();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

/** 登録して、受け取ったCookieの値を返す */
async function signUp() {
  const response = await call(register, { path: "/api/auth/register", body: validUser });
  const cookies = parseSetCookies(response);
  return { access: cookies.access_token.value, refresh: cookies.refresh_token.value };
}

describe("POST /api/auth/register", () => {
  it("201で、ユーザー情報を返す(メールやパスワードは含めない)", async () => {
    const response = await call(register, { path: "/api/auth/register", body: validUser });
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.user).toEqual({ id: expect.any(String), nickname: "はなこ", bio: null, avatarKey: null });
    expect(JSON.stringify(body)).not.toContain("hanako@example.com");
    expect(JSON.stringify(body)).not.toContain("tabi2026go");
  });

  it("アクセストークンのCookie: HttpOnly、SameSite=Lax、Path=/、15分", async () => {
    const cookies = parseSetCookies(await call(register, { path: "/api/auth/register", body: validUser }));
    expect(cookies.access_token.attributes).toEqual(
      expect.arrayContaining(["HttpOnly", "SameSite=Lax", "Path=/", "Max-Age=900"]),
    );
  });

  it("リフレッシュトークンのCookie: HttpOnly、SameSite=Lax、Path=/api/auth、7日", async () => {
    const cookies = parseSetCookies(await call(register, { path: "/api/auth/register", body: validUser }));
    expect(cookies.refresh_token.attributes).toEqual(
      expect.arrayContaining(["HttpOnly", "SameSite=Lax", "Path=/api/auth"]),
    );
    const maxAge = cookies.refresh_token.attributes.find((a) => a.startsWith("Max-Age="));
    const seconds = Number(maxAge?.split("=")[1]);
    expect(seconds).toBeGreaterThan(7 * 24 * 3600 - 5);
    expect(seconds).toBeLessThanOrEqual(7 * 24 * 3600);
  });

  it("本番では、Cookieに Secure が付く。開発(http)では付かない", async () => {
    const dev = parseSetCookies(await call(register, { path: "/api/auth/register", body: validUser }));
    expect(dev.access_token.attributes).not.toContain("Secure");

    await resetDatabase();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_ORIGIN", ORIGIN); // 本番では、許可するOriginの設定が必要
    const prod = parseSetCookies(await call(register, { path: "/api/auth/register", body: validUser }));
    expect(prod.access_token.attributes).toContain("Secure");
    expect(prod.refresh_token.attributes).toContain("Secure");
  });

  it("入力が正しくなければ、400と、項目ごとのエラーを返す", async () => {
    const response = await call(register, {
      path: "/api/auth/register",
      body: { ...validUser, password: "short", nickname: "あ" },
    });
    expect(response.status).toBe(400);
    const { error } = await response.json();
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(Object.keys(error.fields).sort()).toEqual(["nickname", "password"]);
    expect(response.headers.getSetCookie()).toHaveLength(0);
    expect(await prisma.user.count()).toBe(0);
  });

  it("メールが重複していれば409(EMAIL_TAKEN)", async () => {
    await signUp();
    const response = await call(register, {
      path: "/api/auth/register",
      body: { ...validUser, nickname: "べつのなまえ" },
    });
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("EMAIL_TAKEN");
  });

  it("ニックネームが重複していれば409(NICKNAME_TAKEN)", async () => {
    await signUp();
    const response = await call(register, {
      path: "/api/auth/register",
      body: { ...validUser, email: "other@example.com" },
    });
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("NICKNAME_TAKEN");
  });

  it("JSONでない本文なら400", async () => {
    const response = await call(register, { path: "/api/auth/register", rawBody: "{not json" });
    expect(response.status).toBe(400);
  });

  it("Content-TypeがJSONでなければ415(フォームからの送信を受け付けない)", async () => {
    const response = await call(register, {
      path: "/api/auth/register",
      rawBody: "email=a%40example.com&password=x",
      contentType: "application/x-www-form-urlencoded",
    });
    expect(response.status).toBe(415);
    expect(await prisma.user.count()).toBe(0);
  });
});

describe("CSRF対策(Originの確認)", () => {
  it("Originが自分のサイトでなければ403。何も作られない", async () => {
    const response = await call(register, {
      path: "/api/auth/register",
      body: validUser,
      origin: "https://evil.example.com",
    });
    expect(response.status).toBe(403);
    expect(await prisma.user.count()).toBe(0);
    expect(response.headers.getSetCookie()).toHaveLength(0);
  });

  it("Originがなければ403", async () => {
    const response = await call(register, { path: "/api/auth/register", body: validUser, origin: null });
    expect(response.status).toBe(403);
  });

  it("全ての変更系API(ログイン、更新、ログアウト)で確認される", async () => {
    const { refresh: refreshCookie } = await signUp();
    const bad = { origin: "https://evil.example.com", cookies: { refresh_token: refreshCookie } };
    expect((await call(login, { path: "/api/auth/login", body: validUser, ...bad })).status).toBe(403);
    expect((await call(refresh, { path: "/api/auth/refresh", ...bad })).status).toBe(403);
    expect((await call(logout, { path: "/api/auth/logout", ...bad })).status).toBe(403);
  });

  it("本番で、許可するOrigin(APP_ORIGIN)が未設定なら、すべて拒否する", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_ORIGIN", "");
    const response = await call(register, { path: "/api/auth/register", body: validUser });
    expect(response.status).toBe(403);
  });

  it("本番で、APP_ORIGIN と同じOriginなら通る", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_ORIGIN", "https://tabilog.example.com");
    const response = await call(register, {
      path: "/api/auth/register",
      body: validUser,
      origin: "https://tabilog.example.com",
    });
    expect(response.status).toBe(201);
  });
});

describe("POST /api/auth/login", () => {
  beforeEach(async () => {
    await signUp();
  });

  it("200で、ユーザー情報とCookieを返す", async () => {
    const response = await call(login, {
      path: "/api/auth/login",
      body: { email: validUser.email, password: validUser.password },
    });
    expect(response.status).toBe(200);
    expect((await response.json()).user.nickname).toBe("はなこ");
    const cookies = parseSetCookies(response);
    expect(cookies.access_token.value).toBeTruthy();
    expect(cookies.refresh_token.value).toBeTruthy();
  });

  it("メールの大文字小文字や前後の空白は、区別しない", async () => {
    const response = await call(login, {
      path: "/api/auth/login",
      body: { email: "  HanaKo@Example.com ", password: validUser.password },
    });
    expect(response.status).toBe(200);
  });

  it("パスワード違いと、存在しないメールは、同じ401(同じ本文)で、Cookieは付かない", async () => {
    const wrongPassword = await call(login, {
      path: "/api/auth/login",
      body: { email: validUser.email, password: "wrong-pass-1" },
    });
    const unknownEmail = await call(login, {
      path: "/api/auth/login",
      body: { email: "nobody@example.com", password: "tabi2026go" },
    });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(await wrongPassword.json()).toEqual(await unknownEmail.json());
    expect(wrongPassword.headers.getSetCookie()).toHaveLength(0);
    expect(unknownEmail.headers.getSetCookie()).toHaveLength(0);
  });

  it("入力が足りなければ400", async () => {
    const response = await call(login, { path: "/api/auth/login", body: { email: validUser.email } });
    expect(response.status).toBe(400);
  });
});

describe("POST /api/auth/refresh", () => {
  it("有効なリフレッシュトークンで、新しいCookieが発行される", async () => {
    const { refresh: oldRefresh } = await signUp();
    const response = await call(refresh, { path: "/api/auth/refresh", cookies: { refresh_token: oldRefresh } });
    expect(response.status).toBe(200);
    const cookies = parseSetCookies(response);
    expect(cookies.access_token.value).toBeTruthy();
    expect(cookies.refresh_token.value).not.toBe(oldRefresh);
  });

  it("古いリフレッシュトークンを再び使うと401。Cookieは削除される", async () => {
    const { refresh: oldRefresh } = await signUp();
    await call(refresh, { path: "/api/auth/refresh", cookies: { refresh_token: oldRefresh } });
    const reuse = await call(refresh, { path: "/api/auth/refresh", cookies: { refresh_token: oldRefresh } });
    expect(reuse.status).toBe(401);
    const cookies = parseSetCookies(reuse);
    expect(cookies.access_token.attributes).toContain("Max-Age=0");
    expect(cookies.refresh_token.attributes).toContain("Max-Age=0");
    expect(cookies.refresh_token.attributes).toContain("Path=/api/auth");
  });

  it("Cookieがなければ401", async () => {
    const response = await call(refresh, { path: "/api/auth/refresh" });
    expect(response.status).toBe(401);
  });

  it("アクセストークンを、リフレッシュ用のCookieに入れても401", async () => {
    const { access } = await signUp();
    const response = await call(refresh, { path: "/api/auth/refresh", cookies: { refresh_token: access } });
    expect(response.status).toBe(401);
  });
});

describe("POST /api/auth/logout", () => {
  it("Cookieを削除し、リフレッシュトークンを無効にする", async () => {
    const { refresh: refreshCookie } = await signUp();
    const response = await call(logout, { path: "/api/auth/logout", cookies: { refresh_token: refreshCookie } });
    expect(response.status).toBe(200);
    const cookies = parseSetCookies(response);
    expect(cookies.access_token.attributes).toContain("Max-Age=0");
    expect(cookies.refresh_token.attributes).toContain("Max-Age=0");

    const after = await call(refresh, { path: "/api/auth/refresh", cookies: { refresh_token: refreshCookie } });
    expect(after.status).toBe(401);
  });

  it("Cookieがなくても、200で成功する", async () => {
    const response = await call(logout, { path: "/api/auth/logout" });
    expect(response.status).toBe(200);
  });
});

describe("GET /api/auth/me", () => {
  it("有効なアクセストークンなら、ユーザー情報を返す(Originは不要)", async () => {
    const { access } = await signUp();
    const response = await call(me, {
      method: "GET",
      path: "/api/auth/me",
      cookies: { access_token: access },
      origin: null,
    });
    expect(response.status).toBe(200);
    expect((await response.json()).user.nickname).toBe("はなこ");
  });

  it("Cookieがなければ401", async () => {
    const response = await call(me, { method: "GET", path: "/api/auth/me", origin: null });
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("UNAUTHORIZED");
  });

  it("リフレッシュトークンを、アクセス用のCookieに入れても401", async () => {
    const { refresh: refreshCookie } = await signUp();
    const response = await call(me, {
      method: "GET",
      path: "/api/auth/me",
      cookies: { access_token: refreshCookie },
      origin: null,
    });
    expect(response.status).toBe(401);
  });

  it("他のCookieが混ざっていても、読み取れる", async () => {
    const { access } = await signUp();
    const response = await call(me, {
      method: "GET",
      path: "/api/auth/me",
      cookies: { theme: "dark", access_token: access, other: "x" },
      origin: null,
    });
    expect(response.status).toBe(200);
  });
});

describe("共通", () => {
  it("想定外のエラーでは、内部の情報を返さず、500だけを返す", async () => {
    vi.stubEnv("JWT_ACCESS_SECRET", ""); // サーバーの設定ミスを再現
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await call(register, { path: "/api/auth/register", body: validUser });
    expect(response.status).toBe(500);
    const text = JSON.stringify(await response.json());
    expect(text).toContain("INTERNAL_ERROR");
    expect(text).not.toContain("JWT_ACCESS_SECRET");
    spy.mockRestore();
  });
});

