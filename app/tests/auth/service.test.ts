import { beforeEach, describe, expect, it } from "vitest";
import {
  AuthError,
  getCurrentUser,
  loginUser,
  logoutSession,
  refreshSession,
  registerUser,
} from "@/lib/auth/service";
import { hashToken, verifyAccessToken, verifyRefreshToken } from "@/lib/auth/tokens";
import { verifyPassword } from "@/lib/auth/password";
import { prisma, resetDatabase } from "../helpers/db";

const input = { email: "hanako@example.com", password: "tabi2026go", nickname: "はなこ" };
const DAY = 24 * 60 * 60 * 1000;
const at = (base: Date, ms: number) => new Date(base.getTime() + ms);

async function expectAuthError(promise: Promise<unknown>, code: string) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(AuthError);
  expect((error as AuthError).code).toBe(code);
}

beforeEach(async () => {
  await resetDatabase();
});

describe("新規登録", () => {
  it("ユーザーを作り、トークンを返す。パスワードはハッシュで保存される", async () => {
    const { user, tokens } = await registerUser(input);

    expect(user).toEqual({ id: expect.any(String), nickname: "はなこ", bio: null, avatarKey: null });
    expect(await verifyAccessToken(tokens.accessToken)).toEqual({ userId: user.id });
    expect((await verifyRefreshToken(tokens.refreshToken))?.userId).toBe(user.id);

    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row.passwordHash).not.toContain(input.password);
    expect(await verifyPassword(row.passwordHash, input.password)).toBe(true);
  });

  it("返すユーザー情報に、メールやパスワードのハッシュは含まれない", async () => {
    const { user } = await registerUser(input);
    expect(Object.keys(user).sort()).toEqual(["avatarKey", "bio", "id", "nickname"]);
  });

  it("リフレッシュトークンは、ハッシュにしてDBに保存される(トークン自体は保存しない)", async () => {
    const { tokens } = await registerUser(input);
    const rows = await prisma.refreshToken.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].tokenHash).toBe(hashToken(tokens.refreshToken));
    expect(rows[0].tokenHash).not.toBe(tokens.refreshToken);
    expect(rows[0].revokedAt).toBeNull();
  });

  it("同じメールでは登録できない", async () => {
    await registerUser(input);
    await expectAuthError(registerUser({ ...input, nickname: "べつのなまえ" }), "EMAIL_TAKEN");
  });

  it("同じニックネームでは登録できない", async () => {
    await registerUser(input);
    await expectAuthError(registerUser({ ...input, email: "other@example.com" }), "NICKNAME_TAKEN");
  });
});

describe("ログイン", () => {
  beforeEach(async () => {
    await registerUser(input);
    await prisma.refreshToken.deleteMany();
  });

  it("正しいメールとパスワードで、トークンが発行される", async () => {
    const { user, tokens } = await loginUser({ email: input.email, password: input.password });
    expect(user.nickname).toBe("はなこ");
    expect(await verifyAccessToken(tokens.accessToken)).toEqual({ userId: user.id });
    expect(await prisma.refreshToken.count()).toBe(1);
  });

  it("パスワードが違えば失敗する", async () => {
    await expectAuthError(loginUser({ email: input.email, password: "wrong-pass-1" }), "INVALID_CREDENTIALS");
    expect(await prisma.refreshToken.count()).toBe(0);
  });

  it("存在しないメールでも、パスワード違いと同じエラーになる(登録の有無を教えない)", async () => {
    await expectAuthError(
      loginUser({ email: "nobody@example.com", password: "tabi2026go" }),
      "INVALID_CREDENTIALS",
    );
  });

  it("ログインのたびに、別のリフレッシュトークンが発行される(複数の端末で使える)", async () => {
    await loginUser({ email: input.email, password: input.password });
    await loginUser({ email: input.email, password: input.password });
    expect(await prisma.refreshToken.count()).toBe(2);
  });
});

describe("トークンの更新(ローテーション)", () => {
  it("新しいトークンが発行され、古いリフレッシュトークンは使えなくなる", async () => {
    const { tokens: first } = await registerUser(input);
    const { tokens: second } = await refreshSession(first.refreshToken);

    expect(second.refreshToken).not.toBe(first.refreshToken);
    expect(await verifyAccessToken(second.accessToken)).not.toBeNull();

    const old = await prisma.refreshToken.findUniqueOrThrow({ where: { tokenHash: hashToken(first.refreshToken) } });
    expect(old.revokedAt).not.toBeNull();

    // 古いトークンで、もう一度更新はできない
    await expectAuthError(refreshSession(first.refreshToken), "INVALID_TOKEN");
  });

  it("使用済みトークンが再び使われたら、そのユーザーの全トークンを無効にする(盗難の疑い)", async () => {
    const { user, tokens: first } = await registerUser(input);
    const { tokens: second } = await refreshSession(first.refreshToken);

    // 古いトークンの再利用 → 失敗し、新しいトークン(second)も巻き添えで無効になる
    await expectAuthError(refreshSession(first.refreshToken), "INVALID_TOKEN");
    await expectAuthError(refreshSession(second.refreshToken), "INVALID_TOKEN");

    const active = await prisma.refreshToken.count({ where: { userId: user.id, revokedAt: null } });
    expect(active).toBe(0);
  });

  it("再利用の検知は、他のユーザーのトークンには影響しない", async () => {
    const { tokens: mine } = await registerUser(input);
    const { tokens: other } = await registerUser({
      email: "taro@example.com",
      password: "tabi2026go",
      nickname: "たろう",
    });
    const { tokens: next } = await refreshSession(mine.refreshToken);
    await expectAuthError(refreshSession(mine.refreshToken), "INVALID_TOKEN"); // 再利用
    expect(next.refreshToken).toBeTruthy();
    await expect(refreshSession(other.refreshToken)).resolves.toBeTruthy();
  });

  it("期限(7日)が切れたトークンでは更新できない", async () => {
    const now = new Date("2026-12-04T00:00:00Z");
    const { tokens } = await registerUser(input, now);
    await expectAuthError(refreshSession(tokens.refreshToken, at(now, 7 * DAY + 60_000)), "INVALID_TOKEN");
    await expect(refreshSession(tokens.refreshToken, at(now, 6 * DAY))).resolves.toBeTruthy();
  });

  it("でたらめなトークンでは更新できない", async () => {
    await expectAuthError(refreshSession("not-a-token"), "INVALID_TOKEN");
    await expectAuthError(refreshSession(""), "INVALID_TOKEN");
  });

  it("アクセストークンでは更新できない", async () => {
    const { tokens } = await registerUser(input);
    await expectAuthError(refreshSession(tokens.accessToken), "INVALID_TOKEN");
  });

  it("署名は正しいが、DBにないトークンでは更新できない", async () => {
    const { tokens } = await registerUser(input);
    await prisma.refreshToken.deleteMany();
    await expectAuthError(refreshSession(tokens.refreshToken), "INVALID_TOKEN");
  });
});

describe("ログアウト", () => {
  it("リフレッシュトークンが無効になり、更新できなくなる", async () => {
    const { tokens } = await registerUser(input);
    await logoutSession(tokens.refreshToken);
    await expectAuthError(refreshSession(tokens.refreshToken), "INVALID_TOKEN");
  });

  it("他の端末のトークンは、そのまま使える", async () => {
    const { tokens: phone } = await registerUser(input);
    const { tokens: pc } = await loginUser({ email: input.email, password: input.password });
    await logoutSession(phone.refreshToken);
    await expect(refreshSession(pc.refreshToken)).resolves.toBeTruthy();
  });

  it("無効なトークンや、すでにログアウト済みでも、エラーにならない", async () => {
    const { tokens } = await registerUser(input);
    await logoutSession(tokens.refreshToken);
    await expect(logoutSession(tokens.refreshToken)).resolves.toBeUndefined();
    await expect(logoutSession("garbage")).resolves.toBeUndefined();
    await expect(logoutSession("")).resolves.toBeUndefined();
  });
});

describe("ログイン中のユーザー情報", () => {
  it("アクセストークンから、ユーザー情報を取得できる", async () => {
    const { user, tokens } = await registerUser(input);
    expect(await getCurrentUser(tokens.accessToken)).toEqual(user);
  });

  it("無効なトークンなら null", async () => {
    expect(await getCurrentUser("garbage")).toBeNull();
  });

  it("リフレッシュトークンでは取得できない", async () => {
    const { tokens } = await registerUser(input);
    expect(await getCurrentUser(tokens.refreshToken)).toBeNull();
  });

  it("ユーザーが削除されていたら null", async () => {
    const { user, tokens } = await registerUser(input);
    await prisma.user.delete({ where: { id: user.id } });
    expect(await getCurrentUser(tokens.accessToken)).toBeNull();
  });
});
