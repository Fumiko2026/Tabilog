/** 遠くの富士山、おだやかな海、丘の上の白い家をイメージした、旅のイラスト(コードで描いたSVG) */
export function TravelIllustration({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 480 240"
      role="img"
      aria-label="海の向こうに富士山が見える、丘の上の白い家のイラスト"
      className={className}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="tabilog-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2d6d6" />
          <stop offset="0.6" stopColor="#f9e8de" />
          <stop offset="1" stopColor="#fdf4e8" />
        </linearGradient>
        <linearGradient id="tabilog-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b9cfd3" />
          <stop offset="1" stopColor="#8fb0b8" />
        </linearGradient>
        <linearGradient id="tabilog-fuji" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a99bb0" />
          <stop offset="1" stopColor="#cdbfc9" />
        </linearGradient>
      </defs>

      {/* 空 */}
      <rect width="480" height="240" fill="url(#tabilog-sky)" />

      {/* 夕日とやわらかな雲 */}
      <circle cx="150" cy="92" r="30" fill="#f0c6bf" opacity="0.6" />
      <circle cx="150" cy="92" r="19" fill="#f5d3cb" opacity="0.9" />
      <g fill="#ffffff" opacity="0.75">
        <ellipse cx="70" cy="50" rx="44" ry="6" />
        <ellipse cx="98" cy="42" rx="24" ry="5" />
        <ellipse cx="300" cy="36" rx="38" ry="5" />
      </g>

      {/* 遠くの富士山 */}
      <path d="M170 150 L246 70 Q272 52 298 70 L378 150 Z" fill="url(#tabilog-fuji)" />
      <path d="M246 70 Q272 52 298 70 L288 80 L278 73 L270 84 L260 75 L252 80 Z" fill="#fbf4f1" />

      {/* 海 */}
      <rect y="148" width="480" height="92" fill="url(#tabilog-sea)" />
      {/* 夕日の光の道と波の光 */}
      <g stroke="#fbeee4" strokeLinecap="round" opacity="0.8">
        <line x1="128" y1="156" x2="172" y2="156" strokeWidth="2" />
        <line x1="136" y1="165" x2="164" y2="165" strokeWidth="2" />
        <line x1="120" y1="174" x2="180" y2="174" strokeWidth="2" />
        <line x1="40" y1="166" x2="74" y2="166" strokeWidth="1.5" opacity="0.7" />
        <line x1="230" y1="160" x2="266" y2="160" strokeWidth="1.5" opacity="0.7" />
        <line x1="20" y1="186" x2="64" y2="186" strokeWidth="1.5" opacity="0.7" />
      </g>

      {/* 丘 */}
      <path d="M200 240 C240 204 300 156 372 150 C424 146 456 158 480 166 L480 240 Z" fill="#b6c9b8" />
      <path d="M0 240 L0 214 Q60 198 130 220 Q168 232 190 240 Z" fill="#8fae98" />
      <path d="M250 240 C300 214 380 190 480 196 L480 240 Z" fill="#8fae98" />

      {/* 丘の上の白い家 */}
      <g>
        {/* 奥の棟 */}
        <rect x="372" y="124" width="26" height="28" fill="#f1e7e2" />
        {/* 母屋 */}
        <rect x="334" y="114" width="42" height="38" fill="#ffffff" />
        <rect x="334" y="111" width="42" height="4" fill="#f4eae6" />
        <rect x="372" y="121" width="26" height="3" fill="#ebe0db" />
        {/* アーチの扉と窓 */}
        <path d="M346 152 V136 a6 6 0 0 1 12 0 V152 Z" fill="#c98a96" />
        <rect x="362" y="124" width="8" height="11" rx="4" fill="#9db7bf" />
        <rect x="379" y="132" width="7" height="10" rx="3.5" fill="#9db7bf" />
        {/* ブーゲンビリア */}
        <circle cx="332" cy="130" r="5" fill="#d98fa0" />
        <circle cx="337" cy="124" r="4" fill="#e3a3b0" />
        <circle cx="330" cy="138" r="4" fill="#e3a3b0" />
      </g>

      {/* 糸杉とオリーブの木 */}
      <ellipse cx="414" cy="132" rx="7" ry="22" fill="#6f8f7a" />
      <ellipse cx="436" cy="146" rx="12" ry="10" fill="#7f9f88" />

      {/* 丘の上へ続く、金色の道 */}
      <path
        d="M40 234 C120 220 220 218 290 190 S346 164 352 154"
        fill="none"
        stroke="#c4a574"
        strokeWidth="2"
        strokeDasharray="2 7"
        strokeLinecap="round"
      />
    </svg>
  );
}
