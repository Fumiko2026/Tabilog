import type { Tokens } from "./service";

// 認証フロー設計書の「Cookieの設定」
export const ACCESS_COOKIE = "access_token";
export const REFRESH_COOKIE = "refresh_token";

const ACCESS_PATH = "/";
const REFRESH_PATH = "/api/auth"; // リフレッシュトークンは、認証のAPIにだけ送られるようにする
const ACCESS_MAX_AGE_SECONDS = 15 * 60;

function serialize(name: string, value: string, options: { maxAge: number; path: string }): string {
  const parts = [
    `${name}=${value}`,
    `Max-Age=${options.maxAge}`,
    `Path=${options.path}`,
    "HttpOnly", // JavaScriptから読めない(XSSでの盗難対策)
    "SameSite=Lax", // 他のサイトからのPOSTなどに、Cookieを付けない(CSRF対策)
  ];
  if (process.env.NODE_ENV === "production") {
    parts.push("Secure"); // HTTPSの通信でだけ送る。localhost(http)の開発では付けない
  }
  if (options.maxAge === 0) {
    parts.push("Expires=Thu, 01 Jan 1970 00:00:00 GMT");
  }
  return parts.join("; ");
}

/** ログイン・更新のときに、ブラウザへ保存させるCookie(2つ) */
export function buildAuthCookies(tokens: Tokens, now: Date = new Date()): string[] {
  const refreshMaxAge = Math.max(0, Math.floor((tokens.refreshTokenExpiresAt.getTime() - now.getTime()) / 1000));
  return [
    serialize(ACCESS_COOKIE, tokens.accessToken, { maxAge: ACCESS_MAX_AGE_SECONDS, path: ACCESS_PATH }),
    serialize(REFRESH_COOKIE, tokens.refreshToken, { maxAge: refreshMaxAge, path: REFRESH_PATH }),
  ];
}

/** ログアウトなどで、Cookieを削除させる。削除は、保存したときと同じPathを指定する必要がある */
export function buildClearCookies(): string[] {
  return [
    serialize(ACCESS_COOKIE, "", { maxAge: 0, path: ACCESS_PATH }),
    serialize(REFRESH_COOKIE, "", { maxAge: 0, path: REFRESH_PATH }),
  ];
}

/** リクエストの Cookie ヘッダから、指定した名前の値を取り出す */
export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) {
    return undefined;
  }
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) {
      continue;
    }
    if (part.slice(0, index).trim() === name) {
      return part.slice(index + 1).trim();
    }
  }
  return undefined;
}
