"use client";

import { useState } from "react";
import { DefaultAvatar } from "@/components/DefaultAvatar";

/** ユーザーのアイコン。画像を設定していない(または読み込めない)ときは、初期のアイコンを出す */
export function Avatar({
  user,
  size = 36,
}: {
  user: { id: string; avatarKey: string | null };
  size?: number;
}) {
  const src = user.avatarKey ? `/api/avatars/${user.id}?v=${encodeURIComponent(user.avatarKey)}` : null;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return <DefaultAvatar size={size} />;
  }
  return (
    // 転送先(S3)の期限つきURLを使うため、next/image ではなく、通常の img を使う
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      onError={() => setFailedSrc(src)}
      className="shrink-0 rounded-full bg-brand-50 object-cover"
      style={{ width: size, height: size }}
    />
  );
}
