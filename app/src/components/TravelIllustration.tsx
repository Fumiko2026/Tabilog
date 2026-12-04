/** 夕暮れの富士山と丘をイメージした、旅のイラスト(コードで描いたSVG) */
export function TravelIllustration({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 480 240"
      role="img"
      aria-label="夕暮れの富士山と、やわらかな丘のイラスト"
      className={className}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="tabilog-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3d3d2" />
          <stop offset="0.55" stopColor="#f9e6dc" />
          <stop offset="1" stopColor="#fdf4e6" />
        </linearGradient>
        <linearGradient id="tabilog-mountain" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a98a9b" />
          <stop offset="1" stopColor="#c7aab3" />
        </linearGradient>
      </defs>

      <rect width="480" height="240" fill="url(#tabilog-sky)" />

      {/* 夕日 */}
      <circle cx="368" cy="82" r="34" fill="#ebb9b6" opacity="0.75" />
      <circle cx="368" cy="82" r="22" fill="#f2c9c4" opacity="0.9" />

      {/* 雲 */}
      <g fill="#ffffff" opacity="0.7">
        <ellipse cx="96" cy="64" rx="44" ry="8" />
        <ellipse cx="124" cy="56" rx="26" ry="7" />
        <ellipse cx="300" cy="40" rx="36" ry="6" />
      </g>

      {/* 富士山 */}
      <path d="M96 196 L196 74 Q232 44 268 74 L372 196 Z" fill="url(#tabilog-mountain)" />
      <path d="M196 74 Q232 44 268 74 L252 92 L238 80 L226 96 L214 82 L204 90 Z" fill="#fbf4f1" />

      {/* 奥の丘 */}
      <path d="M0 176 Q70 140 150 168 T300 160 T480 172 L480 240 L0 240 Z" fill="#b9cbbd" />
      {/* 手前の丘 */}
      <path d="M0 204 Q90 170 190 198 T360 192 T480 200 L480 240 L0 240 Z" fill="#8fae98" />

      {/* 旅の道(金色の点線)と、紙飛行機 */}
      <path
        d="M30 226 C120 200 190 214 262 190 S392 150 440 120"
        fill="none"
        stroke="#c4a574"
        strokeWidth="2"
        strokeDasharray="2 7"
        strokeLinecap="round"
      />
      <path d="M440 120 L418 112 L426 120 L418 124 Z" fill="#c4a574" />
    </svg>
  );
}
