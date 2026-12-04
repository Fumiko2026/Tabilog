import { errorResponse } from "@/lib/http";
import { EngagementError } from "./service";

const STATUS_BY_CODE = { NOT_FOUND: 404, FORBIDDEN: 403, INVALID_CURSOR: 400 } as const;

/** いいね・コメントの想定内エラーを、HTTPレスポンスに変える。それ以外のエラーは、そのまま投げ直す */
export function engagementErrorResponse(error: unknown): Response {
  if (!(error instanceof EngagementError)) {
    throw error;
  }
  const fields: Record<string, string> | undefined =
    error.code === "INVALID_CURSOR" ? { cursor: error.message } : undefined;
  return errorResponse(STATUS_BY_CODE[error.code], error.code, error.message, fields);
}
