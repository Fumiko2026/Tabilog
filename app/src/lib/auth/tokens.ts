import { createHash, randomUUID } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

// 要件定義書: アクセストークン15分、リフレッシュトークン7日
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

const ISSUER = "tabilog";
const AUDIENCE = "tabilog";
const ALGORITHM = "HS256";
const MIN_SECRET_LENGTH = 32;

type TokenType = "access" | "refresh";

/**
 * 署名の鍵を環境変数から読む。アクセス用とリフレッシュ用で、別の鍵にする。
 * 設定がない、または短すぎる場合は、エラーにする(弱い鍵のまま動かさない)。
 */
function getKey(type: TokenType): Uint8Array {
  const name = type === "access" ? "JWT_ACCESS_SECRET" : "JWT_REFRESH_SECRET";
  const secret = process.env[name];
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`環境変数 ${name} が、未設定、または${MIN_SECRET_LENGTH}文字未満です`);
  }
  return new TextEncoder().encode(secret);
}

const toSeconds = (date: Date) => Math.floor(date.getTime() / 1000);

/** アクセストークン(15分)を作る。引数 now は、テストで時刻を指定するためのもの */
export async function createAccessToken(userId: string, now: Date = new Date()): Promise<string> {
  const issuedAt = toSeconds(now);
  return new SignJWT({ type: "access" satisfies TokenType })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + ACCESS_TOKEN_TTL_SECONDS)
    .sign(getKey("access"));
}

/** リフレッシュトークン(7日)を作る。jti はトークンごとの一意な番号 */
export async function createRefreshToken(
  userId: string,
  now: Date = new Date(),
): Promise<{ token: string; jti: string; expiresAt: Date }> {
  const issuedAt = toSeconds(now);
  const expiresAtSeconds = issuedAt + REFRESH_TOKEN_TTL_SECONDS;
  const jti = randomUUID();
  const token = await new SignJWT({ type: "refresh" satisfies TokenType })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setJti(jti)
    .setIssuedAt(issuedAt)
    .setExpirationTime(expiresAtSeconds)
    .sign(getKey("refresh"));
  return { token, jti, expiresAt: new Date(expiresAtSeconds * 1000) };
}

/**
 * トークンを検証して、中身を返す。無効なら、理由を問わず null を返す。
 * (署名の不一致、期限切れ、改ざん、種類の取り違えなどを、外に区別して見せない)
 */
async function verify(token: string, type: TokenType, now: Date) {
  try {
    const { payload } = await jwtVerify(token, getKey(type), {
      algorithms: [ALGORITHM], // alg: none などの、想定外の方式を拒否する
      issuer: ISSUER,
      audience: AUDIENCE,
      currentDate: now,
    });
    if (payload.type !== type || typeof payload.sub !== "string") {
      return null;
    }
    return payload as typeof payload & { sub: string };
  } catch (error) {
    // 鍵の設定ミスは、無効なトークンではなく、サーバーの不具合なので、隠さない
    if (error instanceof Error && error.message.startsWith("環境変数")) {
      throw error;
    }
    return null;
  }
}

export async function verifyAccessToken(
  token: string,
  now: Date = new Date(),
): Promise<{ userId: string } | null> {
  const payload = await verify(token, "access", now);
  return payload ? { userId: payload.sub } : null;
}

export async function verifyRefreshToken(
  token: string,
  now: Date = new Date(),
): Promise<{ userId: string; jti: string } | null> {
  const payload = await verify(token, "refresh", now);
  if (!payload || typeof payload.jti !== "string") {
    return null;
  }
  return { userId: payload.sub, jti: payload.jti };
}

/**
 * トークンのハッシュ(SHA-256)。DBには、トークンそのものではなく、これを保存する。
 * トークンはランダムで十分に長いので、パスワードのような遅いハッシュは不要。
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
