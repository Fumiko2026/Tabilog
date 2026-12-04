import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/AuthShell";
import { RegisterForm } from "@/components/AuthForms";

export const metadata: Metadata = { title: "新規登録 | Tabilog in Japan" };

export default function RegisterPage() {
  return (
    <AuthShell title="Tabilog in Japan へ、ようこそ">
      <Suspense>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
