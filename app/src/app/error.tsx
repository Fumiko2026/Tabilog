"use client";

import Link from "next/link";
import { useEffect } from "react";
import { PageContainer } from "@/components/PageContainer";
import { buttonStyles } from "@/components/ui/Button";

/**
 * 画面の表示中に、想定外のエラーが起きたときの画面(ヘッダーなどはそのまま残る)。
 * エラーの詳しい内容は、利用者には見せない。digest(目印の番号)だけを出して、サーバーのログと照らせるようにする。
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error); // 開発者がブラウザで調べるため
  }, [error]);

  return (
    <PageContainer>
      <div role="alert" className="rounded-3xl border border-line bg-surface p-8 text-center shadow-soft">
        <h1 className="font-serif text-xl font-semibold">うまく表示できませんでした</h1>
        <p className="mt-3 text-sm leading-7 text-muted">
          一時的な不具合かもしれません。もう一度お試しください。
          <br />
          それでも直らないときは、少し時間をおいてからお試しください。
        </p>
        {error.digest && <p className="mt-3 text-xs text-muted">エラー番号: {error.digest}</p>}
        <div className="mt-6 flex flex-col items-center gap-3">
          <button type="button" onClick={reset} className={buttonStyles("primary")}>
            もう一度試す
          </button>
          <Link href="/" className={buttonStyles("ghost")}>
            タイムラインへ戻る
          </Link>
        </div>
      </div>
    </PageContainer>
  );
}
