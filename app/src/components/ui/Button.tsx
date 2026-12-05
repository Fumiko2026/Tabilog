import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost";
type Size = "md" | "sm" | "compact";

/** ボタンの見た目。<button> にも、<Link> にも、同じ見た目を使えるよう、クラス名だけを返す関数にしてある */
export function buttonStyles(variant: Variant = "primary", size: Size = "md"): string {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-wide transition-colors " +
    "disabled:cursor-not-allowed disabled:opacity-60";
  const sizes = {
    md: "min-h-12 px-7 text-base", // タッチしやすい高さ(48px)
    sm: "min-h-10 px-5 text-sm whitespace-nowrap",
    compact: "min-h-10 px-3.5 text-sm whitespace-nowrap sm:px-5", // 狭い画面のヘッダー用(ボタンが折り返さないように)
  };
  const variants = {
    primary: "bg-brand-600 text-white shadow-sm hover:bg-brand-700 active:bg-brand-800",
    secondary: "border border-brand-600 bg-surface text-brand-700 hover:bg-brand-50",
    ghost: "text-brand-700 hover:bg-brand-50",
  };
  return `${base} ${sizes[size]} ${variants[variant]}`;
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size };

export function Button({ variant = "primary", size = "md", className = "", type = "button", ...rest }: Props) {
  return <button type={type} className={`${buttonStyles(variant, size)} ${className}`} {...rest} />;
}
