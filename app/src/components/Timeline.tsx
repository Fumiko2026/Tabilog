"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PostCard } from "@/components/PostCard";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonStyles } from "@/components/ui/Button";
import { fetchMe, type PublicUser } from "@/lib/client/auth";
import { loadPosts, type PostView } from "@/lib/client/posts";

type Feed = "all" | "following";
// どのタブのデータか(feed)を一緒に持つ。タブを切り替えた直後は、feed が一致しない = 読み込み中
type Data = { feed: Feed; posts: PostView[]; nextCursor: string | null; failed: boolean };

const TABS: { feed: Feed; label: string }[] = [
  { feed: "all", label: "すべて" },
  { feed: "following", label: "フォロー中" },
];

export function Timeline() {
  const router = useRouter();
  const [feed, setFeed] = useState<Feed>("all");
  const [data, setData] = useState<Data | null>(null);
  const [me, setMe] = useState<PublicUser | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchMe()
      .then((user) => !cancelled && setMe(user))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadPosts({ feed })
      .then((page) => !cancelled && setData({ feed, ...page, failed: false }))
      .catch(() => !cancelled && setData({ feed, posts: [], nextCursor: null, failed: true }));
    return () => {
      cancelled = true;
    };
  }, [feed]);

  const loading = data?.feed !== feed;

  function selectTab(next: Feed) {
    // 「フォロー中」は、ログインが必要。ログインしていなければ、ログイン画面へ(ログイン後に、ここへ戻る)
    if (next === "following" && !me) {
      router.push("/login?next=/");
      return;
    }
    setMoreError(false);
    setFeed(next);
  }

  async function loadMore() {
    if (!data?.nextCursor || loadingMore) return;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const page = await loadPosts({ feed, cursor: data.nextCursor });
      setData((current) =>
        current && current.feed === feed ? { ...current, posts: [...current.posts, ...page.posts], nextCursor: page.nextCursor } : current,
      );
    } catch {
      setMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div>
      <div role="tablist" aria-label="表示の切り替え" className="mb-6 flex rounded-full border border-line bg-surface p-1 shadow-sm">
        {TABS.map((tab) => (
          <button
            key={tab.feed}
            type="button"
            role="tab"
            id={`tab-${tab.feed}`}
            aria-selected={feed === tab.feed}
            aria-controls="timeline-panel"
            onClick={() => selectTab(tab.feed)}
            className={
              "min-h-11 flex-1 rounded-full text-sm font-medium transition-colors " +
              (feed === tab.feed ? "bg-brand-600 text-white shadow-sm" : "text-brand-700 hover:bg-brand-50")
            }
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div id="timeline-panel" role="tabpanel" aria-labelledby={`tab-${feed}`} aria-busy={loading}>
        {loading && (
          <p role="status" className="py-16 text-center text-muted">
            読み込んでいます…
          </p>
        )}

        {!loading && data?.failed && <Alert>投稿を読み込めませんでした。時間をおいて、もう一度お試しください。</Alert>}

        {!loading && data && !data.failed && data.posts.length === 0 && <EmptyState feed={feed} />}

        {!loading && data && data.posts.length > 0 && (
          <>
            <ul className="space-y-6">
              {data.posts.map((post, index) => (
                <li key={post.id}>
                  <PostCard post={post} priority={index === 0} />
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
        )}
      </div>

      {/* 投稿ボタン。ログインしていなければ、Proxyがログイン画面へ回す */}
      <Link
        href="/posts/new"
        aria-label="旅の思い出を投稿する"
        className={`${buttonStyles("primary")} fixed bottom-6 right-5 z-10 !min-h-14 gap-2 !px-6 shadow-soft sm:right-[max(1.25rem,calc(50%-21rem))]`}
      >
        <span aria-hidden className="text-xl leading-none">
          ＋
        </span>
        投稿する
      </Link>
    </div>
  );
}

function EmptyState({ feed }: { feed: Feed }) {
  return (
    <div className="rounded-3xl border border-line bg-surface p-8 text-center shadow-soft">
      <p className="font-serif text-lg font-semibold text-ink">
        {feed === "following" ? "フォロー中の人の投稿は、まだありません" : "まだ投稿がありません"}
      </p>
      <p className="mt-3 text-sm leading-7 text-muted">
        {feed === "following"
          ? "気になる人をフォローすると、ここに旅の思い出が並びます。"
          : "最初の旅の思い出を、投稿してみませんか。"}
      </p>
    </div>
  );
}
