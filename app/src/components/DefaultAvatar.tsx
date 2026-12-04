/** アイコン画像を設定していない人に表示する、共通の初期画像(やさしい色の人型) */
export function DefaultAvatar({ size = 36, label }: { size?: number; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <circle cx="20" cy="20" r="20" fill="#f2dcdd" />
      <circle cx="20" cy="16" r="6.5" fill="#d49aa0" />
      <path d="M7 35c1.5-7 6.5-10.5 13-10.5S31.500 28 33 35c-3.200 3-7.500 4.500-13 4.500S10.200 38 7 35Z" fill="#d49aa0" />
    </svg>
  );
}
