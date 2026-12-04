"use client";

import { useEffect, useState } from "react";
import { PostCard } from "@/components/PostCard";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { loadPosts, type PostView } from "@/lib/client/posts";

type Data = { userId: string; posts: PostView[]; nextCursor: string | null; failed: boolean };

/** そのユーザーの投稿の一覧(新しい順。「もっと見る」で続きを読み込む) */
export function UserPosts({ userId, isMe }: { userId: string; isMe: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadPosts({ userId })
      .then((page) => !cancelled && setData({ userId, ...page, failed: false }))
      .catch(() => !cancelled && setData({ userId, posts: [], nextCursor: null, failed: true }));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function loadMore() {
    if (!data?.nextCursor || loadingMore) return;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const page = await loadPosts({ userId, cursor: data.nextCursor });
      setData((current) =>
        current && current.userId === userId
          ? { ...current, posts: [...current.posts, ...page.posts], nextCursor: page.nextCursor }
          : current,
      );
    } catch {
      setMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  }

  if (data?.userId !== userId) {
    return (
      <p role="status" className="py-12 text-center text-muted">
        読み込んでいます…
      </p>
    );
  }
  if (data.failed) return <Alert>投稿を読み込めませんでした。時間をおいて、もう一度お試しください。</Alert>;
  if (data.posts.length === 0) {
    return (
      <div className="rounded-3xl border border-line bg-surface p-8 text-center shadow-soft">
        <p className="font-serif text-lg font-semibold text-ink">まだ投稿がありません</p>
        <p className="mt-3 text-sm leading-7 text-muted">
          {isMe ? "最初の旅の思い出を、投稿してみませんか。" : "投稿されると、ここに表示されます。"}
        </p>
      </div>
    );
  }
  return (
    <>
      <ul className="space-y-6">
        {data.posts.map((post) => (
          <li key={post.id}>
            <PostCard post={post} />
          </li>
        ))}
      </ul>
      <div className="mt-8 text-center">
        {data.nextCursor ? (
          <>
            {moreError && <p role="alert" className="mb-3 text-sm text-danger-600">続きを読み込めませんでした。</p>}
            <Button variant="secondary" onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? "読み込んでいます…" : "もっと見る"}
            </Button>
          </>
        ) : (
          <p className="text-sm text-muted">ここまでです</p>
        )}
      </div>
    </>
  );
}
