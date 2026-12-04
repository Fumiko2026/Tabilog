// 画面から、いいね・コメントのAPIを使うための部品

import type { CommentView } from "@/lib/engagement/service";
import { apiFetch } from "./auth";
import { toError } from "./posts";

export type { CommentView };

/** いいね・取り消し。サーバーが数えた、現在のいいね数を返す */
export async function setLiked(postId: string, liked: boolean): Promise<{ liked: boolean; likeCount: number }> {
  const response = await apiFetch(`/api/posts/${postId}/like`, { method: liked ? "PUT" : "DELETE" });
  if (!response.ok) throw await toError(response);
  return response.json();
}

export async function loadComments(
  postId: string,
  cursor?: string,
): Promise<{ comments: CommentView[]; nextCursor: string | null }> {
  const query = new URLSearchParams(cursor ? { cursor } : {});
  const response = await fetch(`/api/posts/${postId}/comments?${query}`);
  if (!response.ok) throw await toError(response);
  return response.json();
}

export async function addComment(postId: string, body: string): Promise<CommentView> {
  const response = await apiFetch(`/api/posts/${postId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ body }),
  });
  if (!response.ok) throw await toError(response);
  return ((await response.json()) as { comment: CommentView }).comment;
}

export async function removeComment(commentId: string): Promise<void> {
  const response = await apiFetch(`/api/comments/${commentId}`, { method: "DELETE" });
  if (!response.ok) throw await toError(response);
}
