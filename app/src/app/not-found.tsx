import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/PageContainer";
import { buttonStyles } from "@/components/ui/Button";

export const metadata: Metadata = { title: "ページが見つかりません" };

/** どの画面にも当てはまらないアドレス(404)のときの画面 */
export default function NotFound() {
  return (
    <PageContainer>
      <div className="rounded-3xl border border-line bg-surface p-8 text-center shadow-soft">
        <h1 className="font-serif text-xl font-semibold">ページが見つかりませんでした</h1>
        <p className="mt-3 text-sm leading-7 text-muted">アドレスが違うか、ページが移動したかもしれません。</p>
        <Link href="/" className={`${buttonStyles("primary")} mt-6`}>
          タイムラインへ戻る
        </Link>
      </div>
    </PageContainer>
  );
}
