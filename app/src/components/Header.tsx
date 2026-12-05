"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { APP_NAME, APP_TAGLINE } from "@/lib/app-info";
import { buttonStyles } from "@/components/ui/Button";
import { fetchMe, notifyAuthChanged, onAuthChanged, postJson, type PublicUser } from "@/lib/client/auth";

// undefined = 確認中、null = ログインしていない
type AuthState = PublicUser | null | undefined;

export function Header() {
  const pathname = usePathname();
  const [user, setUser] = useState<AuthState>(undefined);

  // 画面を移動したとき、ログイン・ログアウトしたときに、ログイン状態を取り直す
  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetchMe()
        .then((me) => !cancelled && setUser(me))
        .catch(() => !cancelled && setUser(null));
    };
    load();
    const stop = onAuthChanged(load);
    return () => {
      cancelled = true;
      stop();
    };
  }, [pathname]);

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
        <Link href="/" className="flex items-baseline gap-2" aria-label={`${APP_NAME} トップページへ`}>
          <span className="font-serif text-xl font-semibold tracking-wider text-brand-700 min-[400px]:text-2xl">{APP_NAME}</span>
          <span className="hidden text-xs tracking-widest text-gold-600 sm:inline">{APP_TAGLINE}</span>
        </Link>

        <nav aria-label="アカウント" className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/search"
            aria-label="さがす"
            className="flex h-11 w-11 items-center justify-center rounded-full text-brand-700 transition-colors hover:bg-brand-50"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              <circle cx="11" cy="11" r="6.500" />
              <path d="m20 20-4.200-4.200" />
            </svg>
          </Link>
          {user === undefined && <span aria-hidden className="h-10 w-24" />}
          {user === null && (
            <>
              <Link href="/login" className={buttonStyles("ghost", "compact")}>
                ログイン
              </Link>
              <Link href="/register" className={buttonStyles("primary", "compact")}>
                新規登録
              </Link>
            </>
          )}
          {user && <UserMenu user={user} />}
        </nav>
      </div>
    </header>
  );
}

function UserMenu({ user }: { user: PublicUser }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // メニューの外を押したとき、Escapeキーを押したときに閉じる
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function logout() {
    setBusy(true);
    await postJson("/api/auth/logout");
    setOpen(false);
    notifyAuthChanged();
    router.push("/");
    router.refresh();
    setBusy(false);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`${user.nickname}さんのメニュー`}
        className="flex h-11 w-11 items-center justify-center rounded-full ring-1 ring-line transition hover:ring-brand-300"
      >
        <Avatar user={user} size={36} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-56 rounded-2xl border border-line bg-surface p-2 shadow-soft"
        >
          <p className="truncate px-3 py-2 font-serif text-base text-ink">{user.nickname}</p>
          <div className="my-1 h-px bg-line" />
          <Link
            href={`/users/${user.id}`}
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex min-h-11 w-full items-center rounded-xl px-3 text-sm text-ink hover:bg-brand-50"
          >
            マイページ
          </Link>
          <Link
            href="/settings/profile"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex min-h-11 w-full items-center rounded-xl px-3 text-sm text-ink hover:bg-brand-50"
          >
            プロフィールを編集
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={logout}
            disabled={busy}
            className="flex min-h-11 w-full items-center rounded-xl px-3 text-left text-sm text-ink hover:bg-brand-50 disabled:opacity-60"
          >
            ログアウト
          </button>
        </div>
      )}
    </div>
  );
}
