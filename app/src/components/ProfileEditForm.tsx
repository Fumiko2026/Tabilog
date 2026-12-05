"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Avatar } from "@/components/Avatar";
import { DefaultAvatar } from "@/components/DefaultAvatar";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonStyles } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/TextAreaField";
import { TextField } from "@/components/ui/TextField";
import { fetchMe, notifyAuthChanged, type PublicUser } from "@/lib/client/auth";
import { ApiError, uploadPhoto } from "@/lib/client/posts";
import { updateMyProfile } from "@/lib/client/users";
import { charCount } from "@/lib/format";

/** プロフィール(ニックネーム・自己紹介)の編集フォーム */
export function ProfileEditForm() {
  const router = useRouter();
  const [me, setMe] = useState<PublicUser | null | undefined>(undefined); // undefined = 確認中
  const [nickname, setNickname] = useState("");
  const [bio, setBio] = useState("");
  const [errors, setErrors] = useState<{ nickname?: string; bio?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // アイコン画像。undefined = 変更なし、null = 初期のアイコンに戻す、文字列 = アップロード済みの新しい画像
  const [avatarKey, setAvatarKey] = useState<string | null | undefined>(undefined);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // 選んだ画像のプレビュー用URLは、使い終わったら解放する
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  useEffect(() => {
    let cancelled = false;
    fetchMe()
      .then((user) => {
        if (cancelled) return;
        setMe(user);
        setNickname(user?.nickname ?? "");
        setBio(user?.bio ?? "");
      })
      .catch(() => !cancelled && setMe(null));
    return () => {
      cancelled = true;
    };
  }, []);

  if (me === undefined) {
    return (
      <p role="status" className="py-10 text-center text-muted">
        読み込んでいます…
      </p>
    );
  }
  if (me === null) {
    return (
      <div className="space-y-4">
        <Alert>ログインが必要です。</Alert>
        <Link href="/login?next=/settings/profile" className={buttonStyles("primary")}>
          ログインする
        </Link>
      </div>
    );
  }

  async function chooseAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // 同じファイルを、続けて選べるようにする
    if (!file) return;
    setAvatarError(null);
    setUploading(true);
    try {
      const key = await uploadPhoto(file);
      setAvatarKey(key);
      setPreview(URL.createObjectURL(file));
    } catch (error) {
      setAvatarError(error instanceof Error ? error.message : "画像のアップロードに失敗しました");
    } finally {
      setUploading(false);
    }
  }

  function resetAvatar() {
    setAvatarKey(null);
    setPreview(null);
    setAvatarError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !me) return;
    setFormError(null);

    const found: typeof errors = {};
    const trimmedNickname = nickname.trim();
    if (charCount(trimmedNickname) < 2 || charCount(trimmedNickname) > 20) found.nickname = "ニックネームは2〜20字で入力してください";
    if (charCount(bio.trim()) > 30) found.bio = "自己紹介は30字以内で入力してください";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const user = await updateMyProfile({
        nickname: trimmedNickname,
        bio: bio.trim(),
        ...(avatarKey !== undefined && { avatarKey }),
      });
      notifyAuthChanged(); // ヘッダーの表示も更新する
      router.push(`/users/${user.id}`);
      router.refresh();
    } catch (error) {
      setSaving(false);
      if (error instanceof ApiError && Object.keys(error.fields).length > 0) {
        setErrors(error.fields);
        setFormError("入力内容を確認してください");
      } else {
        setFormError(error instanceof Error ? error.message : "うまくいきませんでした。もう一度お試しください");
      }
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {formError && <Alert>{formError}</Alert>}

      <div>
        <p className="mb-2 text-base font-medium text-ink">アイコン画像</p>
        <div className="flex items-center gap-4">
          {preview ? (
            // 選んだ画像のプレビュー(このブラウザの中だけにある画像)
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="選んだアイコン画像" className="h-20 w-20 rounded-full object-cover" />
          ) : avatarKey === null ? (
            <DefaultAvatar size={80} />
          ) : (
            <Avatar user={me} size={80} />
          )}
          <div className="flex flex-col items-start gap-1">
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={chooseAvatar}
              className="sr-only"
              aria-label="アイコン画像を選ぶ"
              tabIndex={-1}
            />
            <Button type="button" variant="secondary" onClick={() => fileInput.current?.click()} disabled={uploading || saving}>
              {uploading ? "アップロード中…" : "画像を選ぶ"}
            </Button>
            {(avatarKey ? true : avatarKey === undefined && me.avatarKey) && (
              <button
                type="button"
                onClick={resetAvatar}
                disabled={uploading || saving}
                className="inline-flex min-h-10 items-center text-sm text-brand-700 underline underline-offset-4"
              >
                初期のアイコンに戻す
              </button>
            )}
          </div>
        </div>
        <p className="mt-2 text-[15px] leading-6 text-muted">jpeg・png・webp。「保存する」を押すと、変更が反映されます</p>
        {avatarError && (
          <p role="alert" className="mt-1 text-[15px] leading-6 text-danger-600">
            {avatarError}
          </p>
        )}
      </div>

      <TextField
        label="ニックネーム"
        value={nickname}
        onChange={(event) => setNickname(event.target.value)}
        error={errors.nickname}
        hint="2〜20文字。投稿や検索で表示されます"
        autoComplete="username"
        required
      />
      <TextAreaField
        label="自己紹介"
        value={bio}
        maxChars={30}
        onChange={(event) => setBio(event.target.value)}
        error={errors.bio}
        hint="好きな旅のスタイルなど(30字まで。空でもかまいません)"
      />
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link href={`/users/${me.id}`} className={buttonStyles("secondary")}>
          キャンセル
        </Link>
        <Button type="submit" disabled={saving || uploading} aria-busy={saving}>
          {saving ? "保存しています…" : "保存する"}
        </Button>
      </div>
    </form>
  );
}
