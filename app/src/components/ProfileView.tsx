"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DefaultAvatar } from "@/components/DefaultAvatar";
import { FollowButton } from "@/components/FollowButton";
import { UserPosts } from "@/components/UserPosts";
import { Alert } from "@/components/ui/Alert";
import { buttonStyles } from "@/components/ui/Button";
import { fetchMe, type PublicUser } from "@/lib/client/auth";
import { loadProfile, type Profile } from "@/lib/client/users";

type State =
  | { status: "loading" }
  | { status: "ready"; profile: Profile }
  | { status: "notFound" }
  | { status: "error" };

/** プロフィール画面: 自己紹介、投稿数・フォロー数・フォロワー数、フォローボタン(本人には編集ボタン)、投稿の一覧 */
export function ProfileView({ id }: { id: string }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [me, setMe] = useState<PublicUser | null | undefined>(undefined); // undefined = 確認中

  useEffect(() => {
    let cancelled = false;
    loadProfile(id)
      .then((profile) => !cancelled && setState(profile ? { status: "ready", profile } : { status: "notFound" }))
      .catch(() => !cancelled && setState({ status: "error" }));
    fetchMe()
      .then((user) => !cancelled && setMe(user))
      .catch(() => !cancelled && setMe(null));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (state.status === "loading") {
    return (
      <p role="status" className="py-16 text-center text-muted">
        読み込んでいます…
      </p>
    );
  }
  if (state.status !== "ready") {
    return (
      <div className="space-y-4">
        <Alert>
          {state.status === "notFound"
            ? "このユーザーは見つかりませんでした。"
            : "読み込めませんでした。時間をおいて、もう一度お試しください。"}
        </Alert>
        <Link href="/" className={buttonStyles("secondary")}>
          トップへ戻る
        </Link>
      </div>
    );
  }

  const { profile } = state;
  const isMe = me?.id === profile.id;

  // フォローの操作の結果を、すぐに数字へ反映する
  function handleFollowChange(followed: boolean) {
    setState((current) =>
      current.status === "ready"
        ? {
            status: "ready",
            profile: {
              ...current.profile,
              followedByMe: followed,
              followerCount: Math.max(0, current.profile.followerCount + (followed ? 1 : -1)),
            },
          }
        : current,
    );
  }

  return (
    <div className="space-y-8">
      <section aria-label="プロフィール" className="rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-8">
        <div className="flex items-start gap-4">
          <DefaultAvatar size={72} />
          <div className="min-w-0 flex-1">
            <h1 className="break-words font-serif text-2xl font-semibold leading-snug text-ink">{profile.nickname}</h1>
            {profile.bio ? (
              <p className="mt-2 whitespace-pre-wrap break-words text-[15px] leading-7 text-ink">{profile.bio}</p>
            ) : (
              <p className="mt-2 text-sm text-muted">{isMe ? "自己紹介は、まだありません。" : ""}</p>
            )}
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-3 gap-2 border-t border-line pt-5 text-center">
          <Stat label="投稿" value={profile.postCount} />
          <Stat label="フォロー" value={profile.followingCount} />
          <Stat label="フォロワー" value={profile.followerCount} />
        </dl>

        <div className="mt-6">
          {isMe ? (
            <Link href="/settings/profile" className={`${buttonStyles("secondary")} w-full`}>
              プロフィールを編集
            </Link>
          ) : (
            me !== undefined && (
              <FollowButton
                userId={profile.id}
                nickname={profile.nickname}
                followed={profile.followedByMe}
                loggedIn={me !== null}
                onChange={handleFollowChange}
              />
            )
          )}
        </div>
      </section>

      <section aria-label={`${profile.nickname}さんの投稿`}>
        <h2 className="mb-4 font-serif text-lg font-semibold text-ink">投稿</h2>
        <UserPosts userId={profile.id} isMe={isMe} />
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dd className="font-serif text-xl font-semibold tabular-nums text-ink">{value}</dd>
      <dt className="text-xs text-muted">{label}</dt>
    </div>
  );
}
