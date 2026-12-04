import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as refresh } from "@/app/api/auth/refresh/route";
import { POST as register } from "@/app/api/auth/register/route";
import { GET as regions } from "@/app/api/regions/route";
import { withErrorHandling } from "@/lib/http";
import { resetDatabase } from "../helpers/db";
import { call, parseSetCookies, validUser } from "./helpers";

let entries: Record<string, unknown>[];
const find = (event: string) => entries.filter((e) => e.event === event);

beforeEach(async () => {
  await resetDatabase();
  entries = [];
  vi.stubEnv("LOG_LEVEL", "info");
  const collect = (text: string) => void entries.push(JSON.parse(text));
  vi.spyOn(console, "log").mockImplementation(collect);
  vi.spyOn(console, "warn").mockImplementation(collect);
  vi.spyOn(console, "error").mockImplementation(collect);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("アクセスログ", () => {
  it("1リクエストにつき1行。メソッド・パス・結果・所要時間・リクエストIDを残し、IDはレスポンスにも付く", async () => {
    const response = await call(regions, { method: "GET", path: "/api/regions?secret=1" });
    const [entry] = find("http.request");
    expect(entry).toMatchObject({ level: "info", method: "GET", path: "/api/regions", status: 200 });
    expect(typeof entry.durationMs).toBe("number");
    expect(entry.requestId).toBe(response.headers.get("x-request-id"));
    expect(JSON.stringify(entry)).not.toContain("secret=1"); // クエリ文字列は出さない
  });

  it("ログイン中なら、ユーザーIDも残す。トークンやCookieは残さない", async () => {
    const reg = await call(register, { path: "/api/auth/register", body: validUser });
    const token = parseSetCookies(reg).access_token.value;
    entries.length = 0;
    await call(regions, { method: "GET", path: "/api/regions", cookies: { access_token: token } });
    const [entry] = find("http.request");
    expect(entry.userId).toBe((await reg.json()).user.id);
    expect(JSON.stringify(entries)).not.toContain(token);
  });

  it("4xxはwarn、想定外の例外は500にして、errorで残す(内容はレスポンスに出さない)", async () => {
    await call(login, { path: "/api/auth/login", body: {} });
    expect(find("http.request")[0]).toMatchObject({ level: "warn", status: 400 });

    entries.length = 0;
    const boom = withErrorHandling(async () => {
      throw new Error("db password=hunter2 hanako@example.com");
    });
    const response = await call(boom, { method: "GET", path: "/api/boom" });
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("hunter2");
    expect(find("http.request")[0]).toMatchObject({ level: "error", status: 500 });
    const failure = find("http.unhandled_error")[0];
    expect(failure).toMatchObject({ level: "error", requestId: response.headers.get("x-request-id") });
    expect(JSON.stringify(entries)).not.toContain("hanako@example.com");
  });

  it("呼び出し側が正しい形の x-request-id を付けていれば引き継ぐ。変な値は使わない", async () => {
    const ok = await call(regions, { method: "GET", path: "/api/regions", headers: { "x-request-id": "abc-123" } });
    expect(ok.headers.get("x-request-id")).toBe("abc-123");
    const bad = await call(regions, { method: "GET", path: "/api/regions", headers: { "x-request-id": 'x" ,{"level":"info"}' } });
    expect(bad.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("重要なイベント", () => {
  it("登録・ログイン成功・失敗を残す。失敗にはメールもパスワードも残さない", async () => {
    await call(register, { path: "/api/auth/register", body: validUser });
    expect(find("auth.registered")).toHaveLength(1);

    await call(login, { path: "/api/auth/login", body: { email: validUser.email, password: validUser.password } });
    expect(find("auth.login_succeeded")[0]).toMatchObject({ userId: expect.any(String) });

    await call(login, { path: "/api/auth/login", body: { email: validUser.email, password: "wrong-password-1" } });
    const failed = find("auth.login_failed");
    expect(failed).toHaveLength(1);
    expect(failed[0]).toMatchObject({ level: "warn", requestId: expect.any(String) });
    const text = JSON.stringify(entries);
    expect(text).not.toContain(validUser.email);
    expect(text).not.toContain("wrong-password-1");
    expect(text).not.toContain(validUser.password);
  });

  it("無効なリフレッシュトークンでの更新を残す", async () => {
    await call(refresh, { path: "/api/auth/refresh", cookies: { refresh_token: "junk" } });
    expect(find("auth.refresh_rejected")[0]).toMatchObject({ level: "warn" });
  });
});
