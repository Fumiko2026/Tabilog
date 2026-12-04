import Image from "next/image";

type Photo = { id: string; url: string };

/**
 * 写真を横にスワイプして見られる表示(CSSだけで動く)。
 * 写真は期限つきURLなので、Next.jsの画像変換は使わず、そのまま表示する(unoptimized)
 */
export function PhotoCarousel({ photos, alt, priority = false }: { photos: Photo[]; alt: string; priority?: boolean }) {
  if (photos.length === 0) {
    return null;
  }
  return (
    <div className="relative">
      <ul
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain bg-brand-50 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label={`${alt}の写真(${photos.length}枚)`}
      >
        {photos.map((photo, index) => (
          <li key={photo.id} className="relative aspect-[4/3] w-full shrink-0 snap-center">
            <Image
              src={photo.url}
              alt={photos.length > 1 ? `${alt}の写真 ${index + 1}/${photos.length}` : `${alt}の写真`}
              fill
              unoptimized
              priority={priority && index === 0}
              sizes="(min-width: 672px) 672px, 100vw"
              className="object-cover"
            />
          </li>
        ))}
      </ul>
      {photos.length > 1 && (
        <p className="pointer-events-none absolute right-3 top-3 rounded-full bg-ink/65 px-2.5 py-0.5 text-xs text-white">
          {photos.length}枚 ・ 横にスワイプ
        </p>
      )}
    </div>
  );
}
