import Link from "next/link";
import { DefaultAvatar } from "@/components/DefaultAvatar";
import type { UserSummary } from "@/lib/client/posts";

/** 検索結果などに並べる、ユーザー1人のカード */
export function UserCard({ user }: { user: UserSummary }) {
  return (
    <Link
      href={`/users/${user.id}`}
      className="flex items-center gap-4 rounded-3xl border border-line bg-surface p-4 shadow-soft transition-colors hover:bg-brand-50/50"
    >
      <DefaultAvatar size={52} />
      <div className="min-w-0">
        <p className="truncate font-medium text-ink">{user.nickname}</p>
        {user.bio && <p className="mt-0.5 line-clamp-2 break-words text-sm leading-6 text-muted">{user.bio}</p>}
      </div>
    </Link>
  );
}
