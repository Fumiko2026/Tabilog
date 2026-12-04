import type { Metadata } from "next";
import { Suspense } from "react";
import { SessionCheck } from "@/components/SessionCheck";

export const metadata: Metadata = { title: "ログインの確認 | Tabilog in Japan" };

export default function SessionPage() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-24 text-center text-muted">
      <Suspense>
        <SessionCheck />
      </Suspense>
    </div>
  );
}
