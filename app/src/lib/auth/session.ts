import { ACCESS_COOKIE, readCookie } from "./cookies";
import { verifyAccessToken } from "./tokens";
import { errorResponse } from "@/lib/http";

/**
 * リクエストの Cookie から、ログイン中のユーザーIDを取り出す(未ログインや無効なトークンは undefined)。
 * アクセストークンは、署名と期限だけを確認する(DBは見ない。認証フローの設計どおり)
 */
export async function getViewerId(request: Request): Promise<string | undefined> {
  const token = readCookie(request, ACCESS_COOKIE);
  if (!token) {
    return undefined;
  }
  return (await verifyAccessToken(token))?.userId;
}

export const unauthorized = () => errorResponse(401, "UNAUTHORIZED", "ログインが必要です");
