import Link from "next/link";
import { PhotoCarousel } from "@/components/PhotoCarousel";
import { AuthorLine, Counts, PlaceAndPeriod } from "@/components/PostMeta";
import type { PostView } from "@/lib/posts/service";

/** タイムラインに並べる、投稿1件のカード */
export function PostCard({ post, priority = false }: { post: PostView; priority?: boolean }) {
  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
      <PhotoCarousel photos={post.media} alt={post.placeName} priority={priority} />
      <div className="space-y-3 p-5">
        <AuthorLine post={post} />
        <PlaceAndPeriod post={post} />
        <p className="whitespace-pre-wrap break-words text-[15px] leading-7 text-ink">{post.body}</p>
        <div className="flex items-center justify-between border-t border-line pt-3">
          <Counts post={post} />
          <Link
            href={`/posts/${post.id}`}
            className="inline-flex min-h-10 items-center text-sm font-medium text-brand-700 underline decoration-brand-300 underline-offset-4 hover:text-brand-800"
          >
            くわしく見る
            <span className="sr-only">({post.placeName})</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
