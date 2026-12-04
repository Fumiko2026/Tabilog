"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { fetchMe, notifyAuthChanged, postJson, type PublicUser } from "@/lib/client/auth";
import { getSafeRedirectPath } from "@/lib/redirect";

type ErrorBody = { error?: { code?: string; message?: string; fields?: Record<string, string> } };
type FieldErrors = Record<string, string>;

/** 送信中の状態、エラー表示、成功後の移動を、2つのフォームで共通にした部品 */
function useAuthSubmit(path: "/api/auth/login" | "/api/auth/register") {
  const router = useRouter();
  const params = useSearchParams();
  const next = getSafeRedirectPath(params.get("next"));
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  // すでにログインしているなら、この画面は表示せず、戻り先へ移動する
  useEffect(() => {
    let cancelled = false;
    fetchMe()
      .then((me) => {
        if (me && !cancelled) router.replace(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [router, next]);

  async function submit(event: FormEvent<HTMLFormElement>, body: Record<string, string>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);

    try {
      const result = await postJson<ErrorBody & { user?: PublicUser }>(path, body);
      if (result.ok) {
        notifyAuthChanged();
        router.replace(next);
        router.refresh();
        return;
      }

      const error = result.data.error;
      if (error?.code === "EMAIL_TAKEN") {
        setFieldErrors({ email: error.message ?? "" });
      } else if (error?.code === "NICKNAME_TAKEN") {
        setFieldErrors({ nickname: error.message ?? "" });
      } else if (error?.fields) {
        setFieldErrors(error.fields);
      } else {
        setFormError(error?.message ?? "うまくいきませんでした。時間をおいて、もう一度お試しください。");
      }
    } catch {
      setFormError("通信に失敗しました。電波の良いところで、もう一度お試しください。");
    } finally {
      setSubmitting(false);
    }
  }

  return { submitting, fieldErrors, formError, submit, next };
}

function authLinkHref(base: "/login" | "/register", next: string) {
  return next === "/" ? base : `${base}?next=${encodeURIComponent(next)}`;
}

export function LoginForm() {
  const { submitting, fieldErrors, formError, submit, next } = useAuthSubmit("/api/auth/login");

  return (
    <form
      noValidate
      onSubmit={(event) => {
        const data = new FormData(event.currentTarget);
        void submit(event, { email: String(data.get("email")), password: String(data.get("password")) });
      }}
      className="space-y-5"
    >
      {formError && <Alert>{formError}</Alert>}
      <TextField
        label="メールアドレス"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="example@mail.com"
        required
        error={fieldErrors.email}
      />
      <TextField
        label="パスワード"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={fieldErrors.password}
      />
      <Button type="submit" disabled={submitting} className="w-full">
        {submitting ? "ログインしています…" : "ログイン"}
      </Button>
      <p className="text-center text-sm text-muted">
        はじめての方は{" "}
        <Link href={authLinkHref("/register", next)} className="font-medium text-brand-700 underline underline-offset-4">
          アカウントを作る
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const { submitting, fieldErrors, formError, submit, next } = useAuthSubmit("/api/auth/register");

  return (
    <form
      noValidate
      onSubmit={(event) => {
        const data = new FormData(event.currentTarget);
        void submit(event, {
          email: String(data.get("email")),
          password: String(data.get("password")),
          nickname: String(data.get("nickname")),
        });
      }}
      className="space-y-5"
    >
      {formError && <Alert>{formError}</Alert>}
      <TextField
        label="ニックネーム"
        name="nickname"
        autoComplete="username"
        maxLength={40}
        hint="2〜20文字。投稿や検索で表示されます"
        required
        error={fieldErrors.nickname}
      />
      <TextField
        label="メールアドレス"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="example@mail.com"
        required
        error={fieldErrors.email}
      />
      <TextField
        label="パスワード"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="8文字以上で、英字と数字を含めてください"
        required
        error={fieldErrors.password}
      />
      <Button type="submit" disabled={submitting} className="w-full">
        {submitting ? "登録しています…" : "新規登録する"}
      </Button>
      <p className="text-center text-sm text-muted">
        すでにアカウントをお持ちの方は{" "}
        <Link href={authLinkHref("/login", next)} className="font-medium text-brand-700 underline underline-offset-4">
          ログイン
        </Link>
      </p>
    </form>
  );
}
