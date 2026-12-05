import { useId, type TextareaHTMLAttributes } from "react";
import { charCount } from "@/lib/format";

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "maxLength" | "value"> & {
  label: string;
  value: string;
  maxChars: number;
  hint?: string;
  error?: string;
};

/** 文字数のカウンターつきの文章欄。上限を超えると、数字が赤くなる(送信前に気づける) */
export function TextAreaField({ label, value, maxChars, hint, error, id, className = "", ...rest }: Props) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const count = charCount(value);
  const over = count > maxChars;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className={className}>
      <label htmlFor={fieldId} className="mb-1.5 block text-base font-medium text-ink">
        {label}
      </label>
      <textarea
        id={fieldId}
        value={value}
        rows={4}
        aria-invalid={error || over ? true : undefined}
        aria-describedby={describedBy}
        className={
          "block w-full resize-y rounded-xl border bg-surface px-4 py-3 text-base leading-7 text-ink " +
          "placeholder:text-muted/70 focus:border-brand-600 " +
          (error || over ? "border-danger-600" : "border-field")
        }
        {...rest}
      />
      <div className="mt-1.5 flex items-start justify-between gap-3 text-[15px] leading-6">
        <div>
          {hint && !error && (
            <p id={hintId} className="text-muted">
              {hint}
            </p>
          )}
          {error && (
            <p id={errorId} role="alert" className="text-danger-600">
              {error}
            </p>
          )}
        </div>
        <p className={`shrink-0 tabular-nums ${over ? "font-medium text-danger-600" : "text-muted"}`} aria-live="polite">
          {count} / {maxChars}
        </p>
      </div>
    </div>
  );
}
