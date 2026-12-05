export function Alert({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="rounded-xl border border-danger-600/30 bg-danger-50 px-4 py-3 text-[15px] leading-6 text-danger-600">
      {children}
    </div>
  );
}
