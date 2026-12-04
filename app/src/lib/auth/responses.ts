import { AuthError } from "./service";
import { errorResponse } from "@/lib/http";
import { buildClearCookies } from "./cookies";
import { withCookies } from "@/lib/http";

const STATUS_BY_CODE = {
  EMAIL_TAKEN: 409,
  NICKNAME_TAKEN: 409,
  INVALID_CREDENTIALS: 401,
  INVALID_TOKEN: 401,
} as const;

/** 認証の想定内エラーを、HTTPレスポンスに変える。それ以外のエラーは、そのまま投げ直す */
export function authErrorResponse(error: unknown): Response {
  if (!(error instanceof AuthError)) {
    throw error;
  }
  const response = errorResponse(STATUS_BY_CODE[error.code], error.code, error.message);
  // トークンが無効なときは、ブラウザに残っているCookieも削除させる
  return error.code === "INVALID_TOKEN" ? withCookies(response, buildClearCookies()) : response;
}
