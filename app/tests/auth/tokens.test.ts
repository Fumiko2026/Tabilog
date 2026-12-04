import { SignJWT } from "jose";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  createAccessToken,
  createRefreshToken,
  hashToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "@/lib/auth/tokens";

const USER_ID = "7b0b8e3e-5c63-4d4c-9d65-1f1a0c0f0a11";
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const at = (base: Date, ms: number) => new Date(base.getTime() + ms);
const encode = (s: string) => new TextEncoder().encode(s);

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("有効期限の設定(要件: アクセス15分、リフレッシュ7日)", () => {
  it("アクセストークンは15分、リフレッシュトークンは7日", () => {
    expect(ACCESS_TOKEN_TTL_SECONDS).toBe(15 * 60);
    expect(REFRESH_TOKEN_TTL_SECONDS).toBe(7 * 24 * 60 * 60);
  });
});

describe("アクセストークン", () => {
  it("作ったトークンから、ユーザーIDを取り出せる", async () => {
    const token = await createAccessToken(USER_ID);
    expect(await verifyAccessToken(token)).toEqual({ userId: USER_ID });
  });

  it("14分後はまだ有効、16分後は無効", async () => {
    const now = new Date("2026-12-04T00:00:00Z");
    const token = await createAccessToken(USER_ID, now);
    expect(await verifyAccessToken(token, at(now, 14 * MINUTE))).toEqual({ userId: USER_ID });
    expect(await verifyAccessToken(token, at(now, 16 * MINUTE))).toBeNull();
  });

  it("改ざんされたトークンは無効", async () => {
    const token = await createAccessToken(USER_ID);
    const [header, payload, signature] = token.split(".");
    const tampered = `${header}.${payload}.${signature.slice(0, -2)}xx`;
    expect(await verifyAccessToken(tampered)).toBeNull();
  });

  it("中身(ユーザーID)を書き換えると、無効", async () => {
    const token = await createAccessToken(USER_ID);
    const [header, , signature] = token.split(".");
    const forgedPayload = Buffer.from(JSON.stringify({ sub: "someone-else", type: "access" })).toString(
      "base64url",
    );
    expect(await verifyAccessToken(`${header}.${forgedPayload}.${signature}`)).toBeNull();
  });

  it("別の鍵で署名されたトークンは無効", async () => {
    const forged = await new SignJWT({ type: "access" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(USER_ID)
      .setIssuer("tabilog")
      .setAudience("tabilog")
      .setExpirationTime("15m")
      .sign(encode("another-secret-that-is-long-enough-0123456789"));
    expect(await verifyAccessToken(forged)).toBeNull();
  });

  it("署名なし(alg: none)のトークンは無効", async () => {
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const unsigned = `${b64({ alg: "none", typ: "JWT" })}.${b64({
      sub: USER_ID,
      type: "access",
      iss: "tabilog",
      aud: "tabilog",
      exp: Math.floor(Date.now() / 1000) + 600,
    })}.`;
    expect(await verifyAccessToken(unsigned)).toBeNull();
  });

  it("でたらめな文字列は、エラーにならず無効になる", async () => {
    expect(await verifyAccessToken("")).toBeNull();
    expect(await verifyAccessToken("abc")).toBeNull();
    expect(await verifyAccessToken("a.b.c")).toBeNull();
  });

  it("リフレッシュトークンを、アクセストークンとしては使えない", async () => {
    const { token } = await createRefreshToken(USER_ID);
    expect(await verifyAccessToken(token)).toBeNull();
  });
});

describe("リフレッシュトークン", () => {
  it("作ったトークンから、ユーザーIDとjtiを取り出せる", async () => {
    const created = await createRefreshToken(USER_ID);
    expect(await verifyRefreshToken(created.token)).toEqual({
      userId: USER_ID,
      jti: created.jti,
    });
  });

  it("有効期限は、発行の7日後", async () => {
    const now = new Date("2026-12-04T00:00:00Z");
    const created = await createRefreshToken(USER_ID, now);
    expect(created.expiresAt).toEqual(at(now, 7 * DAY));
  });

  it("6日後はまだ有効、7日と1分後は無効", async () => {
    const now = new Date("2026-12-04T00:00:00Z");
    const { token } = await createRefreshToken(USER_ID, now);
    expect(await verifyRefreshToken(token, at(now, 6 * DAY))).not.toBeNull();
    expect(await verifyRefreshToken(token, at(now, 7 * DAY + MINUTE))).toBeNull();
  });

  it("発行のたびに、違うjtiになる(同じ瞬間でも)", async () => {
    const now = new Date("2026-12-04T00:00:00Z");
    const a = await createRefreshToken(USER_ID, now);
    const b = await createRefreshToken(USER_ID, now);
    expect(a.jti).not.toBe(b.jti);
    expect(a.token).not.toBe(b.token);
  });

  it("アクセストークンを、リフレッシュトークンとしては使えない", async () => {
    const token = await createAccessToken(USER_ID);
    expect(await verifyRefreshToken(token)).toBeNull();
  });

  it("改ざんされたトークンは無効", async () => {
    const { token } = await createRefreshToken(USER_ID);
    expect(await verifyRefreshToken(`${token.slice(0, -2)}xx`)).toBeNull();
  });
});

describe("トークンのハッシュ(DBに保存する形)", () => {
  it("同じトークンなら同じハッシュ、64桁の16進数", () => {
    const a = hashToken("some-token");
    expect(a).toBe(hashToken("some-token"));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it("違うトークンなら、違うハッシュ", () => {
    expect(hashToken("token-a")).not.toBe(hashToken("token-b"));
  });

  it("ハッシュは、元のトークンを含まない", () => {
    expect(hashToken("some-token")).not.toContain("some-token");
  });
});

describe("署名の鍵の設定", () => {
  it("鍵が設定されていなければ、エラーにする(鍵なしで動かさない)", async () => {
    vi.stubEnv("JWT_ACCESS_SECRET", "");
    await expect(createAccessToken(USER_ID)).rejects.toThrow(/JWT_ACCESS_SECRET/);
  });

  it("鍵が短すぎれば、エラーにする", async () => {
    vi.stubEnv("JWT_REFRESH_SECRET", "short");
    await expect(createRefreshToken(USER_ID)).rejects.toThrow(/JWT_REFRESH_SECRET/);
  });
});
