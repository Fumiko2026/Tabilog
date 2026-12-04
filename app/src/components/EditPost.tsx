"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PostForm } from "@/components/PostForm";
import { Alert } from "@/components/ui/Alert";
import { buttonStyles } from "@/components/ui/Button";
import { fetchMe } from "@/lib/client/auth";
import { loadPost, type PostView } from "@/lib/client/posts";

type State = { status: "loading" } | { status: "ready"; post: PostView } | { status: "notFound" } | { status: "forbidden" } | { status: "error" };

/** 編集する投稿を読み込んで、フォームに入れる。本人以外には、フォームを出さない(APIでも、本人以外は403になる) */
export function EditPost({ id }: { id: string }) {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadPost(id), fetchMe()])
      .then(([post, me]) => {
        if (cancelled) return;
        if (!post) setState({ status: "notFound" });
        else if (!me || me.id !== post.author.id) setState({ status: "forbidden" });
        else setState({ status: "ready", post });
      })
      .catch(() => !cancelled && setState({ status: "error" }));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (state.status === "loading") {
    return (
      <p role="status" className="py-10 text-center text-muted">
        読み込んでいます…
      </p>
    );
  }
  if (state.status === "ready") {
    return (
      <div className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-8">
        <PostForm post={state.post} />
      </div>
    );
  }

  const message =
    state.status === "notFound"
      ? "この投稿は見つかりませんでした。削除された可能性があります。"
      : state.status === "forbidden"
        ? "この投稿は、投稿した本人だけが編集できます。"
        : "読み込めませんでした。時間をおいて、もう一度お試しください。";
  return (
    <div className="space-y-4">
      <Alert>{message}</Alert>
      <Link href="/" className={buttonStyles("secondary")}>
        トップへ戻る
      </Link>
    </div>
  );
}
