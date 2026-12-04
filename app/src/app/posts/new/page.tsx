import type { Metadata } from "next";
import { PageContainer } from "@/components/PageContainer";
import { PostForm } from "@/components/PostForm";

export const metadata: Metadata = { title: "旅の思い出を投稿 | Tabilog in Japan" };

// ログインが必要なページ。ログインしていなければ、Proxy(src/proxy.ts)が、ログイン画面へ回す
export default function NewPostPage() {
  return (
    <PageContainer title="旅の思い出を投稿する" description="行った場所と、おすすめのポイントを、写真といっしょに残しましょう。" width="max-w-xl">
      <div className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-8">
        <PostForm />
      </div>
    </PageContainer>
  );
}
