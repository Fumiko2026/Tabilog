// 画面から、プロフィール・フォローのAPIを使うための部品

import type { Profile } from "@/lib/users/service";
import { apiFetch, type PublicUser } from "./auth";
import { toError } from "./posts";

export type { Profile };

/** プロフィールを読み込む。なければ null */
export async function loadProfile(id: string): Promise<Profile | null> {
  const response = await apiFetch(`/api/users/${id}`);
  if (response.status === 404) return null;
  if (!response.ok) throw await toError(response);
  return ((await response.json()) as { profile: Profile }).profile;
}

export async function setFollowing(id: string, following: boolean): Promise<void> {
  const response = await apiFetch(`/api/users/${id}/follow`, { method: following ? "PUT" : "DELETE" });
  if (!response.ok) throw await toError(response);
}

export async function updateMyProfile(input: { nickname: string; bio: string; avatarKey?: string | null }): Promise<PublicUser> {
  const response = await apiFetch("/api/users/me", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw await toError(response);
  return ((await response.json()) as { user: PublicUser }).user;
}
