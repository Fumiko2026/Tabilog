/** 投稿まわりの画面に共通の、中央寄せの枠(スマホでは全幅、PCでは読みやすい幅) */
export function PageContainer({
  title,
  description,
  children,
  width = "max-w-2xl",
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  width?: "max-w-xl" | "max-w-2xl";
}) {
  return (
    <div className={`mx-auto w-full ${width} px-4 pb-20 pt-8`}>
      {title && (
        <header className="mb-6">
          <h1 className="font-serif text-2xl font-semibold tracking-wide text-ink">{title}</h1>
          {description && <p className="mt-2 text-sm leading-7 text-muted">{description}</p>}
        </header>
      )}
      {children}
    </div>
  );
}
