// APIのテスト用の道具: Next.jsを起動せず、ハンドラー関数を直接呼ぶ

export const ORIGIN = "http://localhost:3000";

// ルートごとに、context の型(params の中身)が違うので、ここでは never にして受け入れる
type Handler = (request: Request, context: never) => Promise<Response>;

export async function call(
  handler: Handler,
  options: {
    method?: string;
    path: string;
    body?: unknown;
    rawBody?: string;
    cookies?: Record<string, string>;
    origin?: string | null; // null なら Origin ヘッダを付けない
    contentType?: string | null; // null なら Content-Type を付けない
    params?: Record<string, string>; // /api/posts/[id] の id など
    headers?: Record<string, string>; // 追加のヘッダー
  },
): Promise<Response> {
  const headers = new Headers();
  const origin = options.origin === undefined ? ORIGIN : options.origin;
  if (origin !== null) {
    headers.set("origin", origin);
  }
  for (const [name, value] of Object.entries(options.headers ?? {})) {
    headers.set(name, value);
  }
  const hasBody = options.body !== undefined || options.rawBody !== undefined;
  const contentType = options.contentType === undefined ? "application/json" : options.contentType;
  if (hasBody && contentType !== null) {
    headers.set("content-type", contentType);
  }
  if (options.cookies) {
    headers.set(
      "cookie",
      Object.entries(options.cookies)
        .map(([name, value]) => `${name}=${value}`)
        .join("; "),
    );
  }
  return handler(
    new Request(`${ORIGIN}${options.path}`, {
      method: options.method ?? "POST",
      headers,
      body: options.rawBody ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
    }),
    { params: Promise.resolve(options.params ?? {}) } as never,
  );
}

/** レスポンスの Set-Cookie を、名前ごとに { value, 属性 } に分解する */
export function parseSetCookies(response: Response) {
  const result: Record<string, { value: string; attributes: string[] }> = {};
  for (const line of response.headers.getSetCookie()) {
    const [pair, ...attributes] = line.split(";").map((part) => part.trim());
    const index = pair.indexOf("=");
    result[pair.slice(0, index)] = { value: pair.slice(index + 1), attributes };
  }
  return result;
}

export const validUser = { email: "hanako@example.com", password: "tabi2026go", nickname: "はなこ" };
