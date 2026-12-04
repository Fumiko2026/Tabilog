import { errorResponse } from "@/lib/http";
import { PostError } from "./service";

const STATUS_BY_CODE = {
  NOT_FOUND: 404,
  FORBIDDEN: 403,
  UNAUTHENTICATED: 401,
  INVALID_PREFECTURE: 400,
  INVALID_CURSOR: 400,
  INVALID_PHOTO: 400,
} as const;

/** 投稿の想定内エラーを、HTTPレスポンスに変える。それ以外のエラーは、そのまま投げ直す */
export function postErrorResponse(error: unknown): Response {
  if (!(error instanceof PostError)) {
    throw error;
  }
  const fields: Record<string, string> | undefined =
    error.code === "INVALID_PREFECTURE"
      ? { prefectureId: error.message }
      : error.code === "INVALID_CURSOR"
        ? { cursor: error.message }
        : error.code === "INVALID_PHOTO"
          ? { photoKeys: error.message }
          : undefined;
  return errorResponse(STATUS_BY_CODE[error.code], error.code, error.message, fields);
}
