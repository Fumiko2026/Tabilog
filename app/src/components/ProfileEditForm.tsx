"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonStyles } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/TextAreaField";
import { TextField } from "@/components/ui/TextField";
import { fetchMe, notifyAuthChanged, type PublicUser } from "@/lib/client/auth";
import { ApiError } from "@/lib/client/posts";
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
      const user = await updateMyProfile({ nickname: trimmedNickname, bio: bio.trim() });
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
        <Button type="submit" disabled={saving} aria-busy={saving}>
          {saving ? "保存しています…" : "保存する"}
        </Button>
      </div>
    </form>
  );
}
