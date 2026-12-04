"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonStyles } from "@/components/ui/Button";
import { fetchMe } from "@/lib/client/auth";
import { removePost } from "@/lib/client/posts";

/**
 * 投稿の編集・削除ボタン。投稿した本人にだけ表示する。
 * (表示の出し分けは、見た目だけの話。本当の権限の確認は、APIが必ず行う)
 */
export function OwnerActions({ postId, authorId }: { postId: string; authorId: string }) {
  const router = useRouter();
  const [isOwner, setIsOwner] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchMe()
      .then((me) => !cancelled && setIsOwner(me?.id === authorId))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authorId]);

  if (!isOwner) return null;

  async function handleDelete() {
    if (deleting) return;
    if (!window.confirm("この投稿を削除しますか?\n写真・いいね・コメントも、あわせて削除され、元に戻せません。")) return;
    setDeleting(true);
    setError(null);
    try {
      await removePost(postId);
      router.replace("/");
      router.refresh();
    } catch (e) {
      setDeleting(false);
      setError(e instanceof Error ? e.message : "削除できませんでした");
    }
  }

  return (
    <div className="space-y-3 border-t border-line pt-5">
      {error && <Alert>{error}</Alert>}
      <div className="flex flex-wrap gap-3">
        <Link href={`/posts/${postId}/edit`} className={buttonStyles("secondary", "sm")}>
          編集する
        </Link>
        <Button variant="ghost" size="sm" onClick={handleDelete} disabled={deleting} className="!text-danger-600 hover:!bg-danger-50">
          {deleting ? "削除しています…" : "削除する"}
        </Button>
      </div>
    </div>
  );
}
