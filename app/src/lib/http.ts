import { unstable_rethrow } from "next/navigation";
import type { ZodError } from "zod";

// APIの共通部品: エラーの形、CSRF対策(Origin確認)、JSONの読み取り、想定外エラーの処理

export function errorResponse(
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>,
): Response {
  return Response.json({ error: { code, message, ...(fields ? { fields } : {}) } }, { status });
}

export function validationError(error: ZodError): Response {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    fields[key] ??= issue.message; // 同じ項目の最初のエラーだけ返す
  }
  return errorResponse(400, "VALIDATION_ERROR", "入力内容を確認してください", fields);
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function allowedOrigins(): string[] {
  const configured = (process.env.APP_ORIGIN ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (configured.length > 0) {
    return configured;
  }
  // 開発中だけ、設定がなくても動くようにする。本番で未設定なら、すべて拒否する
  return process.env.NODE_ENV === "production" ? [] : ["http://localhost:3000"];
}

/**
 * CSRF対策: 変更系のリクエストは、自分のサイトからのものだけ受け付ける。
 * 問題がなければ null、拒否するなら403のレスポンスを返す。
 */
export function checkOrigin(request: Request): Response | null {
  if (SAFE_METHODS.has(request.method)) {
    return null;
  }
  const origin = request.headers.get("origin");
  if (!origin || !allowedOrigins().includes(origin)) {
    return errorResponse(403, "FORBIDDEN_ORIGIN", "このリクエストは許可されていません");
  }
  return null;
}

type JsonResult = { ok: true; data: unknown } | { ok: false; response: Response };

/** JSONの本文を読む。Content-TypeがJSONでなければ415(フォームからの送信は受け付けない) */
export async function readJsonBody(request: Request): Promise<JsonResult> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return {
      ok: false,
      response: errorResponse(415, "UNSUPPORTED_MEDIA_TYPE", "JSON形式で送信してください"),
    };
  }
  try {
    return { ok: true, data: await request.json() };
  } catch {
    return { ok: false, response: errorResponse(400, "INVALID_JSON", "JSONの形式が正しくありません") };
  }
}

/** Set-Cookie を付けたレスポンスを作る */
export function withCookies(response: Response, cookies: string[]): Response {
  for (const cookie of cookies) {
    response.headers.append("Set-Cookie", cookie);
  }
  return response;
}

/** 想定外のエラーは、内部の情報を返さず、500だけを返す。詳細は、サーバーのログにだけ残す */
export function withErrorHandling<Context = unknown>(
  handler: (request: Request, context: Context) => Promise<Response>,
) {
  return async (request: Request, context: Context): Promise<Response> => {
    try {
      return await handler(request, context);
    } catch (error) {
      // Next.js自身が、内部の制御(動的な処理への切り替えなど)に使うエラーは、横取りしない
      unstable_rethrow(error);
      const detail = error instanceof Error ? `${error.name}: ${error.message}` : "unknown error";
      console.error("API error:", detail.slice(0, 300));
      return errorResponse(500, "INTERNAL_ERROR", "サーバーでエラーが発生しました");
    }
  };
}
