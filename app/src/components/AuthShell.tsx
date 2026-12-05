import Image from "next/image";
import { APP_NAME, APP_TAGLINE } from "@/lib/app-info";

/** ログイン・新規登録の画面に共通の枠: イラスト、あいさつ文、カード */
export function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 pb-16 pt-6">
      <div className="overflow-hidden rounded-3xl shadow-soft">
        <Image
          src="/tabilogtop.jpg"
          alt="スーツケースを引いて、空港を歩く旅人たちのイラスト"
          width={1200}
          height={800}
          priority
          unoptimized
          className="block h-auto w-full"
        />
      </div>

      <div className="mt-8 text-center">
        <p className="font-serif text-lg tracking-[0.2em] text-brand-700">{APP_NAME}</p>
        <p className="mt-1 text-xs tracking-widest text-gold-600">{APP_TAGLINE}</p>
        <h1 className="mt-4 font-serif text-2xl font-semibold leading-snug text-balance text-ink sm:text-3xl">{title}</h1>
        <p className="mt-4 text-[15px] leading-8 text-muted">
          あなたの旅のメモリーを、
          <br className="sm:hidden" />
          多くの方と共有しませんか？
          <br />
          より一層、思い出深い、大切な思い出になります。
        </p>
      </div>

      <div className="mt-8 rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-8">{children}</div>
    </div>
  );
}
