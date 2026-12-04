import type { Metadata } from "next";
import { PageContainer } from "@/components/PageContainer";
import { ProfileEditForm } from "@/components/ProfileEditForm";

export const metadata: Metadata = { title: "プロフィールを編集 | Tabilog in Japan" };

// ログインが必要なページ(Proxyが確認する)
export default function ProfileSettingsPage() {
  return (
    <PageContainer title="プロフィールを編集する" width="max-w-xl">
      <div className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-8">
        <ProfileEditForm />
      </div>
    </PageContainer>
  );
}
