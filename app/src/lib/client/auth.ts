// ブラウザ側(画面)から、認証のAPIを使うための部品

export type PublicUser = {
  id: string;
  nickname: string;
  bio: string | null;
  avatarKey: string | null;
};

type ApiResult<T> = { ok: boolean; status: number; data: T };

type ApiError = { error?: { code?: string; message?: string; fields?: Record<string, string> } };

/** JSONを送るAPI呼び出し。Cookieは、ブラウザが自動で付ける(Originも、ブラウザが付ける) */
export async function postJson<T = ApiError>(path: string, body?: unknown): Promise<ApiResult<T>> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as T;
  return { ok: response.ok, status: response.status, data };
}

// 複数の場所から同時に「更新」が呼ばれても、実際の通信は1回にまとめる。
// (同じリフレッシュトークンを2回使うと、盗難の疑いとして、ログアウトされてしまうため)
let refreshInFlight: Promise<boolean> | null = null;

function refreshOnce(): Promise<boolean> {
  refreshInFlight ??= postJson("/api/auth/refresh")
    .then((result) => result.ok)
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

/**
 * ログイン中のユーザーを取得する。アクセストークン(15分)が切れていたら、
 * リフレッシュトークンで更新して、もう一度試す。ログインしていなければ null。
 */
export async function fetchMe(): Promise<PublicUser | null> {
  let response = await fetch("/api/auth/me");
  if (response.status === 401 && (await refreshOnce())) {
    response = await fetch("/api/auth/me");
  }
  if (!response.ok) {
    return null;
  }
  return ((await response.json()) as { user: PublicUser }).user;
}

const AUTH_CHANGED = "tabilog:auth-changed";

/** ログイン・ログアウトしたことを、ヘッダーなどに知らせる */
export function notifyAuthChanged(): void {
  window.dispatchEvent(new Event(AUTH_CHANGED));
}

export function onAuthChanged(listener: () => void): () => void {
  window.addEventListener(AUTH_CHANGED, listener);
  return () => window.removeEventListener(AUTH_CHANGED, listener);
}

/**
 * ログインが必要なAPIを呼ぶ共通の関数。401(アクセストークンの期限切れ)なら、
 * 更新してから、1回だけやり直す(認証フロー設計書のとおり)
 */
export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(path, init);
  if (response.status === 401 && (await refreshOnce())) {
    return fetch(path, init);
  }
  return response;
}
