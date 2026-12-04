import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Header } from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tabilog in Japan",
  description: "日本の旅行の思い出を共有するアプリ",
};

export const viewport: Viewport = {
  themeColor: "#fbf7f2",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        {/* ヘッダーは現在のURLを使うので、Suspenseで囲む。読み込み中も、同じ高さの空の枠を出す */}
        <Suspense fallback={<div className="h-16 border-b border-line bg-paper" />}>
          <Header />
        </Suspense>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-line py-8 text-center text-xs tracking-wider text-muted">
          © Tabilog in Japan
        </footer>
      </body>
    </html>
  );
}
