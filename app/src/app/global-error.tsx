"use client";

import "./globals.css";

/**
 * 画面全体(ヘッダーを含む土台)が壊れたときの、最後の砦の画面。
 * 土台そのものが使えないので、自分で <html> と <body> を持ち、部品は使わずに作る。
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ja">
      <body className="flex min-h-screen items-center justify-center px-4">
        <div role="alert" className="w-full max-w-md rounded-3xl border border-line bg-surface p-8 text-center shadow-soft">
          <h1 className="font-serif text-xl font-semibold">うまく表示できませんでした</h1>
          <p className="mt-3 text-sm leading-7 text-muted">一時的な不具合かもしれません。もう一度お試しください。</p>
          {error.digest && <p className="mt-3 text-xs text-muted">エラー番号: {error.digest}</p>}
          <button
            type="button"
            onClick={reset}
            className="mt-6 inline-flex min-h-12 items-center justify-center rounded-full bg-brand-600 px-7 text-base font-medium text-white"
          >
            もう一度試す
          </button>
        </div>
      </body>
    </html>
  );
}
