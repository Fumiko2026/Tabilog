import Link from "next/link";
import { PageContainer } from "@/components/PageContainer";
import { buttonStyles } from "@/components/ui/Button";

export default function PostNotFound() {
  return (
    <PageContainer>
      <div className="rounded-3xl border border-line bg-surface p-8 text-center shadow-soft">
        <h1 className="font-serif text-xl font-semibold">投稿が見つかりませんでした</h1>
        <p className="mt-3 text-sm leading-7 text-muted">削除されたか、アドレスが違うかもしれません。</p>
        <Link href="/" className={`${buttonStyles("primary")} mt-6`}>
          タイムラインへ戻る
        </Link>
      </div>
    </PageContainer>
  );
}
