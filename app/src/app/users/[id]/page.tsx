import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContainer } from "@/components/PageContainer";
import { ProfileView } from "@/components/ProfileView";

export const metadata: Metadata = { title: "プロフィール | Tabilog in Japan" };

async function ProfileContent({ params }: PageProps<"/users/[id]">) {
  const { id } = await params;
  return <ProfileView id={id} />;
}

export default function UserPage(props: PageProps<"/users/[id]">) {
  return (
    <PageContainer>
      <Suspense fallback={<p className="py-16 text-center text-muted">読み込んでいます…</p>}>
        <ProfileContent {...props} />
      </Suspense>
    </PageContainer>
  );
}
