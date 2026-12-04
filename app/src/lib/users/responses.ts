import { errorResponse } from "@/lib/http";
import { UserError } from "./service";

const STATUS_BY_CODE = { NOT_FOUND: 404, NICKNAME_TAKEN: 409, CANNOT_FOLLOW_SELF: 400, INVALID_AVATAR: 400 } as const;

/** ユーザー・フォローの想定内エラーを、HTTPレスポンスに変える。それ以外のエラーは、そのまま投げ直す */
export function userErrorResponse(error: unknown): Response {
  if (!(error instanceof UserError)) {
    throw error;
  }
  const fields: Record<string, string> | undefined =
    error.code === "NICKNAME_TAKEN"
      ? { nickname: error.message }
      : error.code === "INVALID_AVATAR"
        ? { avatarKey: error.message }
        : undefined;
  return errorResponse(STATUS_BY_CODE[error.code], error.code, error.message, fields);
}
