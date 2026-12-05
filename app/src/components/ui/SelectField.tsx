import { useId, type SelectHTMLAttributes } from "react";

type Props = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  error?: string;
  placeholder?: string;
};

/** ラベルつきの選択欄。TextField と同じ見た目・同じ使い方 */
export function SelectField({ label, error, placeholder, id, className = "", children, ...rest }: Props) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = `${selectId}-error`;

  return (
    <div className={className}>
      <label htmlFor={selectId} className="mb-1.5 block text-base font-medium text-ink">
        {label}
      </label>
      <select
        id={selectId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={
          "block min-h-12 w-full rounded-xl border bg-surface px-4 text-base text-ink focus:border-brand-600 " +
          (error ? "border-danger-600" : "border-field")
        }
        {...rest}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {children}
      </select>
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 text-[15px] leading-6 text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}
