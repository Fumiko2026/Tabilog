import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContainer } from "@/components/PageContainer";
import { SearchView } from "@/components/SearchView";

export const metadata: Metadata = { title: "さがす | Tabilog in Japan" };

export default function SearchPage() {
  return (
    <PageContainer title="旅の思い出をさがす" width="max-w-2xl">
      {/* useSearchParams を使う部品は、Suspense で囲む必要がある */}
      <Suspense fallback={<p className="py-10 text-center text-muted">読み込んでいます…</p>}>
        <SearchView />
      </Suspense>
    </PageContainer>
  );
}
