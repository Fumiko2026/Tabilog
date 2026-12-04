import { AsyncLocalStorage } from "node:async_hooks";

// 構造化ログ(1行のJSON)。AWSでは、標準出力が、そのままCloudWatch Logsに集まる。
// 秘密の情報(パスワード・トークン・Cookie・メールなど)は、どんな項目で渡されても出さない。

type Level = "info" | "warn" | "error";
const ORDER: Record<Level, number> = { info: 0, warn: 1, error: 2 };

/** 1回のリクエストの間だけ有効な情報。途中のログ(ログイン失敗など)に、自動でつく */
export type RequestContext = { requestId: string; userId?: string };

const storage = new AsyncLocalStorage<RequestContext>();

export const runWithContext = <T>(context: RequestContext, fn: () => T): T => storage.run(context, fn);
export const getRequestContext = (): RequestContext | undefined => storage.getStore();

// 名前に、これらを含む項目は、値を出さない
const SECRET_KEY = /pass(word)?|token|cookie|authorization|secret|e-?mail|credential/i;
const EMAIL = /[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+/g;
const MAX_STRING = 300;
const MAX_DEPTH = 4;

function clean(value: unknown, depth = 0): unknown {
  if (typeof value === "string") {
    const text = value.replace(EMAIL, "[email]");
    return text.length > MAX_STRING ? `${text.slice(0, MAX_STRING)}…` : text;
  }
  if (value instanceof Error) {
    return { name: value.name, message: clean(value.message) };
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (depth >= MAX_DEPTH) {
    return "[deep]";
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => clean(item, depth + 1));
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, SECRET_KEY.test(key) ? "[redacted]" : clean(item, depth + 1)]),
  );
}

function threshold(): number | null {
  const configured = process.env.LOG_LEVEL;
  if (configured === "silent") return null;
  return configured && configured in ORDER ? ORDER[configured as Level] : ORDER.info;
}

function write(level: Level, event: string, fields: Record<string, unknown> = {}): void {
  const min = threshold();
  if (min === null || ORDER[level] < min) {
    return;
  }
  const entry = { time: new Date().toISOString(), level, event, ...getRequestContext(), ...(clean(fields) as object) };
  // エラーだけ標準エラー出力へ(そのほかは標準出力へ)
  (level === "error" ? console.error : console.log)(JSON.stringify(entry));
}

export const log = {
  info: (event: string, fields?: Record<string, unknown>) => write("info", event, fields),
  warn: (event: string, fields?: Record<string, unknown>) => write("warn", event, fields),
  error: (event: string, fields?: Record<string, unknown>) => write("error", event, fields),
};
