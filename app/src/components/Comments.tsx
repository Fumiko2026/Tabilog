"use client";

import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/TextAreaField";
import { fetchMe, onAuthChanged } from "@/lib/client/auth";
import { addComment, loadComments, removeComment, type CommentView } from "@/lib/client/engagement";
import { charCount } from "@/lib/format";

const MAX = 100;

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("ja-JP", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tokyo" }).format(
    new Date(iso),
  );
}

/** 投稿詳細のコメント欄(一覧・書き込み・自分のコメントの削除) */
export function Comments({ postId }: { postId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [comments, setComments] = useState<CommentView[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [viewerId, setViewerId] = useState<string | null | undefined>(undefined);
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadComments(postId)
      .then((page) => {
        if (cancelled) return;
        setComments(page.comments);
        setNextCursor(page.nextCursor);
      })
      .catch((e) => !cancelled && setLoadError(e instanceof Error ? e.message : "読み込めませんでした"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [postId]);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetchMe()
        .then((me) => !cancelled && setViewerId(me?.id ?? null))
        .catch(() => !cancelled && setViewerId(null));
    };
    load();
    const stop = onAuthChanged(load);
    return () => {
      cancelled = true;
      stop();
    };
  }, []);

  async function more() {
    if (!nextCursor) return;
    try {
      const page = await loadComments(postId, nextCursor);
      setComments((current) => [...current, ...page.comments]);
      setNextCursor(page.nextCursor);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "読み込めませんでした");
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (posting) return;
    setPosting(true);
    setFormError(null);
    try {
      const comment = await addComment(postId, text);
      setComments((current) => [...current, comment]);
      setText("");
      router.refresh();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "うまくいきませんでした");
    } finally {
      setPosting(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("このコメントを削除しますか?")) return;
    try {
      await removeComment(id);
      setComments((current) => current.filter((c) => c.id !== id));
      router.refresh();
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "削除できませんでした");
    }
  }

  const over = charCount(text) > MAX;

  return (
    <section aria-labelledby="comments-title" className="mt-8">
      <h2 id="comments-title" className="mb-3 font-serif text-lg font-semibold text-ink">
        コメント
      </h2>

      {loading && <p className="py-4 text-sm text-muted">読み込んでいます…</p>}
      {loadError && <Alert>{loadError}</Alert>}
      {!loading && comments.length === 0 && !loadError && (
        <p className="py-4 text-sm text-muted">まだコメントはありません</p>
      )}

      <ul className="space-y-3">
        {comments.map((comment) => (
          <li key={comment.id} className="flex gap-3 rounded-2xl border border-line bg-surface p-4">
            <Avatar user={comment.author} size={32} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <a href={`/users/${comment.author.id}`} className="font-medium text-ink hover:underline">
                  {comment.author.nickname}
                </a>
                <time dateTime={comment.createdAt} className="text-xs text-muted">
                  {formatDateTime(comment.createdAt)}
                </time>
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-7 text-ink">{comment.body}</p>
              {viewerId === comment.author.id && (
                <button
                  type="button"
                  onClick={() => remove(comment.id)}
                  className="mt-1 inline-flex min-h-10 items-center text-sm text-danger-600 underline underline-offset-4"
                >
                  削除する
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {nextCursor && (
        <div className="mt-4 text-center">
          <Button variant="secondary" onClick={more}>
            もっと見る
          </Button>
        </div>
      )}

      <div className="mt-6">
        {viewerId ? (
          <form onSubmit={submit} className="space-y-3" noValidate>
            <TextAreaField
              label="コメントを書く"
              value={text}
              maxChars={MAX}
              onChange={(event) => setText(event.target.value)}
              rows={3}
            />
            {formError && <Alert>{formError}</Alert>}
            <Button type="submit" disabled={posting || over || text.trim() === ""}>
              {posting ? "送信中…" : "コメントする"}
            </Button>
          </form>
        ) : (
          viewerId === null && (
            <p className="text-sm text-muted">
              コメントするには、
              <a
                href={`/login?next=${encodeURIComponent(pathname)}`}
                className="text-brand-700 underline underline-offset-4"
              >
                ログイン
              </a>
              してください
            </p>
          )
        )}
      </div>
    </section>
  );
}
