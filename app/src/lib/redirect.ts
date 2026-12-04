// ログイン後などの「戻り先」を、自分のサイト内のパスだけに限定する(オープンリダイレクト対策)

const DEFAULT_PATH = "/";
const BASE = "http://localhost"; // パスを解析するための、仮の基準。値は結果に影響しない
const BLOCKED_PREFIXES = ["/login", "/register", "/session", "/api"];

export function getSafeRedirectPath(next: string | null | undefined): string {
  if (!next || /[\u0000-\u001f\u007f]/.test(next)) {
    return DEFAULT_PATH;
  }

  let url: URL;
  try {
    url = new URL(next, BASE);
  } catch {
    return DEFAULT_PATH;
  }

  // 基準と違うサイトになる(https://... や //... など)ものは、すべて拒否する
  if (url.origin !== BASE) {
    return DEFAULT_PATH;
  }

  const path = url.pathname + url.search;
  const blocked = BLOCKED_PREFIXES.some(
    (prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`),
  );
  return blocked ? DEFAULT_PATH : path;
}
