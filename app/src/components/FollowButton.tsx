"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { setFollowing } from "@/lib/client/users";

/**
 * フォロー・フォロー解除のボタン。押した瞬間に表示を変え(すばやく反応するため)、
 * 失敗したら元に戻す。ログインしていなければ、ログイン画面へ(ログイン後に、このページへ戻る)
 */
export function FollowButton({
  userId,
  nickname,
  followed,
  loggedIn,
  onChange,
}: {
  userId: string;
  nickname: string;
  followed: boolean;
  loggedIn: boolean;
  onChange: (followed: boolean) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    if (!loggedIn) {
      router.push(`/login?next=${encodeURIComponent(`/users/${userId}`)}`);
      return;
    }
    if (busy) return;
    setBusy(true);
    setError(null);
    const next = !followed;
    onChange(next);
    try {
      await setFollowing(userId, next);
    } catch (e) {
      onChange(!next);
      setError(e instanceof Error ? e.message : "うまくいきませんでした");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button
        variant={followed ? "secondary" : "primary"}
        onClick={toggle}
        disabled={busy}
        aria-pressed={followed}
        aria-label={followed ? `${nickname}さんのフォローをやめる` : `${nickname}さんをフォローする`}
      >
        {followed ? "フォロー中" : "フォローする"}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}
