import Link from "next/link";
import { DefaultAvatar } from "@/components/DefaultAvatar";
import { LikeButton } from "@/components/LikeButton";
import { formatPeriod } from "@/lib/format";
import type { PostView } from "@/lib/posts/service";

const iconProps = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export function PlaceIcon() {
  return (
    <svg {...iconProps}>
      <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.800 12 21 12 21Z" />
      <circle cx="12" cy="9.500" r="2.500" />
    </svg>
  );
}

export function CalendarIcon() {
  return (
    <svg {...iconProps}>
      <rect x="4" y="5" width="16" height="15" rx="2.500" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </svg>
  );
}

export function HeartIcon() {
  return (
    <svg {...iconProps}>
      <path d="M12 20s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.300a4.300 4.300 0 0 1 7.500 2.500C19.500 15.400 12 20 12 20Z" />
    </svg>
  );
}

export function CommentIcon() {
  return (
    <svg {...iconProps}>
      <path d="M20 12a8 8 0 0 1-11.800 7L4 20l1.100-3.900A8 8 0 1 1 20 12Z" />
    </svg>
  );
}

/** 投稿者(アイコン・ニックネーム) */
export function AuthorLine({ post }: { post: PostView }) {
  return (
    <Link href={`/users/${post.author.id}`} className="inline-flex min-h-11 items-center gap-2.5 hover:opacity-80">
      <DefaultAvatar size={36} />
      <span className="text-sm font-medium text-ink">{post.author.nickname}</span>
    </Link>
  );
}

/** 行った所・都道府県・旅行期間 */
export function PlaceAndPeriod({ post }: { post: PostView }) {
  return (
    <div className="space-y-1">
      <h2 className="font-serif text-xl font-semibold leading-snug text-ink">{post.placeName}</h2>
      <p className="flex items-center gap-1.5 text-sm text-muted">
        <PlaceIcon />
        <span>
          {post.prefecture.name}
          <span className="text-muted/70">({post.prefecture.regionName})</span>
        </span>
      </p>
      <p className="flex items-center gap-1.5 text-sm text-muted">
        <CalendarIcon />
        <span>{formatPeriod(post.startDate, post.endDate)}</span>
      </p>
    </div>
  );
}

/** いいねボタンと、コメント数 */
export function Counts({ post, syncOnMount = false }: { post: PostView; syncOnMount?: boolean }) {
  return (
    <div className="flex items-center gap-5 text-sm text-muted">
      <LikeButton postId={post.id} likeCount={post.likeCount} likedByMe={post.likedByMe} syncOnMount={syncOnMount} />
      <span className="flex items-center gap-1.5">
        <CommentIcon />
        <span className="sr-only">コメント</span>
        {post.commentCount}
      </span>
    </div>
  );
}
