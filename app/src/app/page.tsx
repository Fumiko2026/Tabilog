import { PageContainer } from "@/components/PageContainer";
import { Timeline } from "@/components/Timeline";

// タイムライン(トップページ)。投稿は、画面側からAPIで読み込む
export default function Home() {
  return (
    <PageContainer>
      <h1 className="sr-only">タイムライン</h1>
      <Timeline />
    </PageContainer>
  );
}
