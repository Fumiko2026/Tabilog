import type { Metadata, Viewport } from "next";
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
        <Header />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-line py-8 text-center text-xs tracking-wider text-muted">
          © Tabilog in Japan
        </footer>
      </body>
    </html>
  );
}
