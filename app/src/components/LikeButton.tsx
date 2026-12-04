"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { HeartIcon } from "@/components/PostMeta";
import { fetchMe } from "@/lib/client/auth";
import { setLiked } from "@/lib/client/engagement";
import { loadPost } from "@/lib/client/posts";

/**
 * いいねボタン。押した瞬間に表示を変え(すばやく反応するため)、失敗したら元に戻す。
 * ログインしていなければ、ログイン画面へ(ログイン後に、このページへ戻る)。
 * syncOnMount: サーバーで作った画面(ログイン状態を知らない)では、表示後に「自分がいいね済みか」を取り直す
 */
export function LikeButton({
  postId,
  likeCount,
  likedByMe,
  syncOnMount = false,
}: {
  postId: string;
  likeCount: number;
  likedByMe: boolean;
  syncOnMount?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState({ liked: likedByMe, count: likeCount });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!syncOnMount) return;
    let cancelled = false;
    loadPost(postId)
      .then((post) => post && !cancelled && setState({ liked: post.likedByMe, count: post.likeCount }))
      .catch(() => {}); // 取り直しに失敗しても、最初の表示のままにする
    return () => {
      cancelled = true;
    };
  }, [postId, syncOnMount]);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const before = state;
    const next = !before.liked;
    try {
      if (!(await fetchMe())) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      setState({ liked: next, count: Math.max(0, before.count + (next ? 1 : -1)) });
      const result = await setLiked(postId, next);
      setState({ liked: result.liked, count: result.likeCount });
    } catch (e) {
      setState(before);
      setError(e instanceof Error ? e.message : "うまくいきませんでした");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col">
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={state.liked}
        aria-label={state.liked ? "いいねを取り消す" : "いいねする"}
        className={`-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm transition-colors hover:bg-brand-50 disabled:opacity-60 ${
          state.liked ? "text-brand-700" : "text-muted"
        }`}
      >
        <span className={state.liked ? "[&_path]:fill-current" : ""}>
          <HeartIcon />
        </span>
        <span aria-live="polite">{state.count}</span>
      </button>
      {error && (
        <p role="alert" className="text-sm text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}
