// ブラウザに守りを固めてもらうための、レスポンスヘッダー。next.config.ts から使う

export type Header = { key: string; value: string };

// 写真の保存先(S3)。表示(img-src)とアップロード(connect-src)で、ブラウザから直接アクセスする
const S3_ORIGIN = "https://*.s3.ap-northeast-1.amazonaws.com";
// 開発では、ローカルの保存先(RustFS)につなぐ
const LOCAL_S3_ORIGIN = "http://localhost:*";

/**
 * lanHost: 同じWi-Fiのスマホから、開発中のアプリを確認するときの、このPCのアドレス(例: 192.168.3.76)。
 * 開発のときだけ有効(本番では、渡されても無視する)
 */
export function buildSecurityHeaders({ production, lanHost }: { production: boolean; lanHost?: string }): Header[] {
  const s3 = production ? [S3_ORIGIN] : [S3_ORIGIN, LOCAL_S3_ORIGIN, ...(lanHost ? [`http://${lanHost}:9000`] : [])];

  const csp = [
    "default-src 'self'",
    // Next.jsが画面に埋め込む小さなスクリプトのため 'unsafe-inline' が必要(nonce方式にすると、全ページが毎回の描画になる)。
    // 開発のホットリロードは eval を使うので、開発だけ許す
    `script-src 'self' 'unsafe-inline'${production ? "" : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${s3.join(" ")}`,
    `connect-src 'self' ${s3.join(" ")}`,
    "font-src 'self' data:",
    "object-src 'none'", // Flashなどのプラグインを禁止
    "base-uri 'self'", // <base> タグで、リンク先をすり替えられないように
    "form-action 'self'",
    "frame-ancestors 'none'", // 他のサイトの <iframe> に埋め込まれない(クリックジャッキング対策)
  ].join("; ");

  const headers: Header[] = [
    { key: "Content-Security-Policy", value: csp },
    { key: "X-Content-Type-Options", value: "nosniff" }, // ファイルの種類の推測を禁止
    { key: "X-Frame-Options", value: "DENY" }, // 古いブラウザ向けの、埋め込み禁止
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
  if (production) {
    // 今後2年間、このサイトには、HTTPSでだけ接続させる
    headers.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" });
  }
  return headers;
}
