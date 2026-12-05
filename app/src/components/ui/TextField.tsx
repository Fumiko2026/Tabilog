import { useId, type InputHTMLAttributes } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string;
};

/** ラベル・入力欄・説明・エラーをひとまとめにした部品。スクリーンリーダーにも、関係が伝わるようにしてある */
export function TextField({ label, hint, error, id, className = "", ...rest }: Props) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-base font-medium text-ink">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        // 文字サイズは16px以上にする(iPhoneで、入力時に画面が勝手に拡大されるのを防ぐ)
        className={
          "block min-h-12 w-full rounded-xl border bg-surface px-4 text-base text-ink " +
          "placeholder:text-muted/70 focus:border-brand-600 " +
          (error ? "border-danger-600" : "border-field")
        }
        {...rest}
      />
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-[15px] leading-6 text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 text-[15px] leading-6 text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}
