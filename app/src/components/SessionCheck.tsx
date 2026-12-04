"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { fetchMe } from "@/lib/client/auth";
import { getSafeRedirectPath } from "@/lib/redirect";

/** ログイン状態を確認する(必要ならトークンを更新する)。ログイン中なら元のページへ、そうでなければログイン画面へ */
export function SessionCheck() {
  const router = useRouter();
  const params = useSearchParams();
  const next = getSafeRedirectPath(params.get("next"));

  useEffect(() => {
    let cancelled = false;
    void fetchMe().then((user) => {
      if (cancelled) return;
      // 戻り先のページは、サーバー側で最新のCookieを見て表示する必要があるため、ページ全体を読み直す
      if (user) {
        window.location.replace(next);
      } else {
        router.replace(`/login?next=${encodeURIComponent(next)}`);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [next, router]);

  return <p role="status">ログインの状態を確認しています…</p>;
}
