import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Comments } from "@/components/Comments";
import { OwnerActions } from "@/components/OwnerActions";
import { PageContainer } from "@/components/PageContainer";
import { PhotoCarousel } from "@/components/PhotoCarousel";
import { AuthorLine, Counts, PlaceAndPeriod } from "@/components/PostMeta";
import { getPost } from "@/lib/posts/service";

export const metadata: Metadata = { title: "投稿 | Tabilog in Japan" };

async function PostContent({ params }: PageProps<"/posts/[id]">) {
  await connection(); // 投稿は、リクエストのたびにDBから読む(ビルド時には読まない)
  const { id } = await params;
  const post = await getPost(id);
  if (!post) notFound();

  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
      <PhotoCarousel photos={post.media} alt={post.placeName} priority />
      <div className="space-y-5 p-5 sm:p-8">
        <AuthorLine post={post} />
        <PlaceAndPeriod post={post} />
        <section aria-label="おすすめポイント" className="rounded-2xl bg-brand-50/70 p-4">
          <h3 className="mb-1 text-xs font-medium tracking-widest text-gold-600">おすすめポイント</h3>
          <p className="whitespace-pre-wrap break-words leading-8 text-ink">{post.body}</p>
        </section>
        <Counts post={post} syncOnMount />
        <OwnerActions postId={post.id} authorId={post.author.id} />
      </div>
      <div className="border-t border-line p-5 sm:px-8 sm:pb-8">
        <Comments postId={post.id} />
      </div>
    </article>
  );
}

export default function PostPage(props: PageProps<"/posts/[id]">) {
  return (
    <PageContainer>
      <p className="mb-4">
        <Link href="/" className="inline-flex min-h-10 items-center text-sm text-brand-700 underline decoration-brand-300 underline-offset-4">
          ← タイムラインへ戻る
        </Link>
      </p>
      <Suspense fallback={<p className="py-10 text-center text-muted">読み込んでいます…</p>}>
        <PostContent {...props} />
      </Suspense>
    </PageContainer>
  );
}
