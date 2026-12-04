import type { Metadata } from "next";
import { Suspense } from "react";
import { EditPost } from "@/components/EditPost";
import { PageContainer } from "@/components/PageContainer";

export const metadata: Metadata = { title: "投稿を編集 | Tabilog in Japan" };

async function EditContent({ params }: PageProps<"/posts/[id]/edit">) {
  const { id } = await params;
  return <EditPost id={id} />;
}

// ログインが必要なページ(Proxyが確認する)。本人かどうかは、EditPost とAPIで確認する
export default function EditPostPage(props: PageProps<"/posts/[id]/edit">) {
  return (
    <PageContainer title="投稿を編集する" width="max-w-xl">
      <Suspense fallback={<p className="py-10 text-center text-muted">読み込んでいます…</p>}>
        <EditContent {...props} />
      </Suspense>
    </PageContainer>
  );
}
