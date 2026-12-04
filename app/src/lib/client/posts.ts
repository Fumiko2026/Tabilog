// 画面から、投稿・写真・地方のAPIを使うための部品

import type { PostView } from "@/lib/posts/service";
import { apiFetch } from "./auth";
import { prepareImage } from "./image";

export type { PostView };
export type Region = { id: number; name: string; prefectures: { id: number; name: string }[] };

export type PostFormValues = {
  startDate: string;
  endDate: string;
  placeName: string;
  prefectureId: number;
  body: string;
  photoKeys: string[];
};

/** APIが返したエラー(項目ごとのメッセージつき) */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function toError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => ({}))) as {
    error?: { message?: string; fields?: Record<string, string> };
  };
  return new ApiError(body.error?.message ?? "うまくいきませんでした。もう一度お試しください", response.status, body.error?.fields);
}

let regionsCache: Promise<Region[]> | undefined;

/** 地方と都道府県の一覧(固定データなので、1回だけ取得する) */
export function loadRegions(): Promise<Region[]> {
  regionsCache ??= fetch("/api/regions")
    .then(async (response) => {
      if (!response.ok) throw await toError(response);
      return ((await response.json()) as { regions: Region[] }).regions;
    })
    .catch((error) => {
      regionsCache = undefined; // 失敗したときは、次回やり直せるようにする
      throw error;
    });
  return regionsCache;
}

/** 写真を、S3へ直接アップロードして、保存先のキーを返す */
export async function uploadPhoto(file: File): Promise<string> {
  const blob = await prepareImage(file);
  const ticketResponse = await apiFetch("/api/uploads/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contentType: blob.type }),
  });
  if (!ticketResponse.ok) throw await toError(ticketResponse);
  const ticket = (await ticketResponse.json()) as { url: string; fields: Record<string, string>; key: string };

  const form = new FormData();
  Object.entries(ticket.fields).forEach(([name, value]) => form.append(name, value));
  form.append("file", blob); // ファイルは、必ず最後に付ける(S3の決まり)
  const upload = await fetch(ticket.url, { method: "POST", body: form });
  if (!upload.ok) {
    throw new ApiError("写真のアップロードに失敗しました。もう一度お試しください", upload.status);
  }
  return ticket.key;
}

export async function savePost(values: PostFormValues, id?: string): Promise<PostView> {
  const response = await apiFetch(id ? `/api/posts/${id}` : "/api/posts", {
    method: id ? "PATCH" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(values),
  });
  if (!response.ok) throw await toError(response);
  return ((await response.json()) as { post: PostView }).post;
}

export async function removePost(id: string): Promise<void> {
  const response = await apiFetch(`/api/posts/${id}`, { method: "DELETE" });
  if (!response.ok) throw await toError(response);
}

export async function loadPost(id: string): Promise<PostView | null> {
  const response = await apiFetch(`/api/posts/${id}`);
  if (response.status === 404) return null;
  if (!response.ok) throw await toError(response);
  return ((await response.json()) as { post: PostView }).post;
}

export type PostSearch = {
  feed?: "all" | "following";
  q?: string;
  region?: string;
  prefecture?: string;
  userId?: string;
  cursor?: string;
};

export type UserSummary = { id: string; nickname: string; bio: string | null; avatarKey: string | null };

/** ユーザーをニックネームで探す */
export async function searchUsers(q: string): Promise<UserSummary[]> {
  const response = await fetch(`/api/users?${new URLSearchParams({ q })}`);
  if (!response.ok) throw await toError(response);
  return ((await response.json()) as { users: UserSummary[] }).users;
}

export async function loadPosts(params: PostSearch): Promise<{
  posts: PostView[];
  nextCursor: string | null;
}> {
  const query = new URLSearchParams();
  // 空の条件は、送らない(サーバーは、空の文字を、正しくない値として扱うため)
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  const response = await apiFetch(`/api/posts?${query}`);
  if (!response.ok) throw await toError(response);
  return response.json();
}
