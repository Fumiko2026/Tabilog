/** 空港のガラス張りのターミナルへ、スーツケースを引いて向かう旅人たちのイラスト(コードで描いたSVG) */
function Traveler({
  x,
  y,
  scale,
  coat,
  suitcase,
}: {
  x: number;
  y: number;
  scale: number;
  coat: string;
  suitcase: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {/* 影 */}
      <ellipse cx="-8" cy="1" rx="30" ry="3.5" fill="#6b5a5f" opacity="0.18" />
      {/* スーツケースと持ち手 */}
      <line x1="-10" y1="-52" x2="-27" y2="-33" stroke="#5a4f55" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="-37" y="-33" width="20" height="29" rx="3.5" fill={suitcase} />
      <line x1="-27" y1="-33" x2="-27" y2="-4" stroke="#ffffff" strokeWidth="1" opacity="0.5" />
      <circle cx="-32" cy="-2" r="1.8" fill="#4a4150" />
      <circle cx="-22" cy="-2" r="1.8" fill="#4a4150" />
      {/* 脚 */}
      <rect x="-6" y="-38" width="4.6" height="37" rx="2" fill="#4a4150" />
      <rect x="1.4" y="-38" width="4.6" height="37" rx="2" fill="#4a4150" />
      {/* コート */}
      <path d="M-9 -77 Q0 -84 9 -77 L12 -36 L-12 -36 Z" fill={coat} />
      {/* 頭と髪 */}
      <circle cx="0" cy="-87" r="6.5" fill="#f0d5c8" />
      <path d="M-6.8 -88 Q-6 -96 1 -95 Q7.5 -94 6.8 -86 Q4 -91 -1 -90 Q-4 -90 -6.8 -88 Z" fill="#5b4a4f" />
    </g>
  );
}

export function TravelIllustration({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 480 240"
      role="img"
      aria-label="スーツケースを引いて、空港のターミナルへ向かう旅人たちのイラスト"
      className={className}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="tabilog-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#efd3d6" />
          <stop offset="0.6" stopColor="#f8e6dd" />
          <stop offset="1" stopColor="#fdf3e6" />
        </linearGradient>
        <linearGradient id="tabilog-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9d8dc" />
          <stop offset="1" stopColor="#e6dcd6" />
        </linearGradient>
        <linearGradient id="tabilog-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ece1d9" />
          <stop offset="1" stopColor="#dccfc6" />
        </linearGradient>
        <radialGradient id="tabilog-glow" cx="0.5" cy="1" r="0.9">
          <stop offset="0" stopColor="#fbe7bd" />
          <stop offset="1" stopColor="#f3d6b0" />
        </radialGradient>
      </defs>

      {/* 空 */}
      <rect width="480" height="240" fill="url(#tabilog-sky)" />
      <circle cx="120" cy="104" r="28" fill="#f3cfc8" opacity="0.55" />
      <g fill="#ffffff" opacity="0.75">
        <ellipse cx="60" cy="40" rx="42" ry="6" />
        <ellipse cx="88" cy="32" rx="22" ry="5" />
        <ellipse cx="170" cy="76" rx="34" ry="5" />
      </g>

      {/* 飛んでいく飛行機と、金色の飛行機雲 */}
      <path
        d="M30 100 C80 88 140 62 214 38"
        fill="none"
        stroke="#c4a574"
        strokeWidth="1.8"
        strokeDasharray="2 6"
        strokeLinecap="round"
      />
      <g transform="translate(224 34) rotate(-24)">
        <ellipse cx="0" cy="0" rx="15" ry="3.2" fill="#ffffff" />
        <path d="M-2 0 L-9 -10 L-5 -10 L5 0 Z" fill="#f4eae6" />
        <path d="M-2 0 L-9 9 L-5 9 L5 0 Z" fill="#e9ddd8" />
        <path d="M-13 0 L-17 -5 L-14 -5 L-9 0 Z" fill="#c98a96" />
      </g>

      {/* 空港ターミナル */}
      <rect x="196" y="76" width="284" height="104" fill="url(#tabilog-glass)" />
      {/* 窓の縦枠と、ガラスの光 */}
      <g stroke="#ffffff" strokeWidth="2" opacity="0.85">
        <line x1="236" y1="76" x2="236" y2="180" />
        <line x1="276" y1="76" x2="276" y2="180" />
        <line x1="372" y1="76" x2="372" y2="180" />
        <line x1="412" y1="76" x2="412" y2="180" />
        <line x1="452" y1="76" x2="452" y2="180" />
        <line x1="196" y1="124" x2="480" y2="124" opacity="0.6" />
      </g>
      <path d="M330 76 L362 76 L318 180 L286 180 Z" fill="#ffffff" opacity="0.18" />
      {/* 自動ドアのあかり */}
      <rect x="298" y="112" width="52" height="68" fill="url(#tabilog-glow)" />
      <line x1="324" y1="112" x2="324" y2="180" stroke="#ffffff" strokeWidth="2" opacity="0.85" />
      {/* ひさし */}
      <rect x="186" y="64" width="294" height="12" rx="2" fill="#fbf7f2" />
      <rect x="186" y="74" width="294" height="3" fill="#cdbfb6" opacity="0.7" />
      {/* 看板 */}
      <rect x="292" y="90" width="64" height="14" rx="7" fill="#9c4a5a" />
      <circle cx="304" cy="97" r="2.4" fill="#fbf7f2" />
      <rect x="311" y="95.5" width="36" height="3" rx="1.5" fill="#fbf7f2" opacity="0.9" />

      {/* 地面 */}
      <rect y="180" width="480" height="60" fill="url(#tabilog-floor)" />
      <rect y="180" width="480" height="3" fill="#c9bab0" opacity="0.6" />
      <g stroke="#ffffff" strokeLinecap="round" opacity="0.55">
        <line x1="20" y1="232" x2="120" y2="232" strokeWidth="2" />
        <line x1="150" y1="218" x2="250" y2="218" strokeWidth="2" />
        <line x1="330" y1="200" x2="440" y2="200" strokeWidth="2" />
      </g>

      {/* 植え込み */}
      <ellipse cx="462" cy="178" rx="22" ry="9" fill="#8fae98" />
      <ellipse cx="214" cy="180" rx="16" ry="7" fill="#9db9a4" />

      {/* 旅人たち(ターミナルへ向かう) */}
      <Traveler x={118} y={216} scale={1.1} coat="#9c4a5a" suitcase="#c4a574" />
      <Traveler x={196} y={204} scale={0.96} coat="#6f8f7a" suitcase="#e5b3b9" />
      <Traveler x={264} y={194} scale={0.84} coat="#5a4f63" suitcase="#f6f0ea" />
    </svg>
  );
}
