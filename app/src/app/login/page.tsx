import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "@/components/AuthForms";

export const metadata: Metadata = { title: "ログイン | Tabilog in Japan" };

export default function LoginPage() {
  return (
    <AuthShell title="おかえりなさい">
      {/* useSearchParams を使う部品は、Suspense で囲む必要がある */}
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
