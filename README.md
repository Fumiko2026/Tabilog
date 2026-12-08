# TripCard

〜旅の思い出を１枚ずつ〜

日本国内の旅の思い出を、写真と「おすすめポイント」で共有する、旅行記録のSNSです。
投稿を見て、いいね・コメント・フォローができ、地方や都道府県、キーワードで探せます。

> 学習・ポートフォリオ目的で、設計(要件定義・DB・API・認証フロー)から、実装・テスト・CI・AWS構築までを一人で行っています。

| | |
|---|---|
| 公開URL | 課題の確認後に停止しました(AWS 東京リージョンで公開していました。再構築は infra/ の Terraform で可能) |
| デモ | 下の GIF / [動画(webm)](docs/demo/tripcard-demo.webm) |
| 設計書 | [docs/](docs/) |

## デモ

スマートフォン(iPhone 13 の画面サイズ)での操作です。新規登録 → いいね・コメント → 写真つきの投稿 → 検索 → フォロー → アイコンの変更。

![TripCard のデモ](docs/demo/tripcard-demo.gif)

撮影は、台本どおりに自動で操作して録画しています(`app/e2e/demo/record-demo.mjs`)。デモ用のデータベースと、自分の写真(`docs/demo-photos/`、Git には入れない)を用意すれば、同じ動画を撮り直せます。

![トップ画像](app/public/tabilogtop.jpg)

*トップ画像は、AIで生成した画像です(商用利用・公開可の条件で利用)。*

## 主な機能

| 分類 | 内容 |
|---|---|
| 認証 | メールアドレス+パスワードで登録・ログイン・ログアウト。ニックネーム、自己紹介(30字)、アイコン画像の設定 |
| 投稿 | 旅行期間、行った場所、地方→都道府県、おすすめポイント(100字)、写真4枚まで。自分の投稿の編集・削除 |
| 見る | タイムライン(すべて/フォロー中)、投稿詳細、「もっと見る」での続き読み込み |
| 反応 | いいね、コメント(100字)、フォロー |
| 探す | 投稿の検索(地方・都道府県・キーワード)、ユーザー検索(ニックネーム) |
| プロフィール | 投稿一覧、投稿数・フォロー数・フォロワー数 |

スマートフォンでの利用を前提にした、レスポンシブなデザインです(落ち着いた、大人の女性向けの雰囲気)。

## 技術スタック

| 領域 | 採用技術 | バージョン |
|---|---|---|
| フレームワーク | Next.js(App Router)/ React / TypeScript | 16.5.0 / 19.3.1 / 5.9.3 |
| スタイル | Tailwind CSS | 4.3.3 |
| DB・ORM | PostgreSQL / Prisma(+ `@prisma/adapter-pg`) | 17 / 7.10.1 |
| 認証 | 自作JWT([jose](https://github.com/panva/jose))/ argon2(`@node-rs/argon2`) | 6.2.19 / 2.2.2 |
| 入力検証 | Zod | 4.6.7 |
| 写真の保存 | Amazon S3(署名つきPOSTで、ブラウザから直接アップロード)/ AWS SDK v3 | 3.1185.0 |
| テスト | Vitest(単体・API)/ Playwright(E2E) | 5.1.2 / 1.65.2 |
| 品質 | ESLint / GitHub Actions(CI) | 10.16.0 |
| インフラ | AWS(EC2・RDS・S3・ECR・CloudWatch・SNS)/ Terraform / Docker / Caddy | Terraform 1.17.1、AWS provider ~> 6.75 |
| 実行環境 | Node.js / Docker | 26.13.0 / 29.9.2 |

ローカルの開発では、DB は PostgreSQL、写真の保存先は S3 互換の [RustFS](https://github.com/rustfs/rustfs) を、`docker compose` で動かします。

## 構成

```mermaid
flowchart LR
  U[ブラウザ] -- HTTPS --> C[Caddy<br/>自動HTTPS]
  subgraph EC2[EC2 / Docker]
    C --> A[Next.js<br/>画面 + API]
  end
  A --> R[(RDS<br/>PostgreSQL)]
  A -. 署名つきPOST/URLを発行 .-> U
  U -- 写真を直接アップロード/表示 --> S[(S3<br/>非公開バケット)]
  A -- ログ --> L[CloudWatch Logs]
  L --> M[アラーム] --> N[SNS: メール通知]
```

- 画面とAPIを1つの Next.js にまとめ、同じドメインで配信します(HttpOnly Cookie を扱いやすくするため)。
- 写真は、アプリのサーバーを通さず、署名つきPOSTでブラウザから S3 へ直接アップロードします。バケットは非公開で、表示には期限つきURLを使います。
- AWS は Terraform で構築します([infra/](infra/README.md))。

## セキュリティ

| 項目 | 対策 |
|---|---|
| 認証 | アクセストークン15分・リフレッシュトークン7日を、HttpOnly + Secure + SameSite=Lax の Cookie に保存。リフレッシュは、使うたびに交換(ローテーション)し、使用済みトークンの再利用を検知したら、全トークンを無効化 |
| パスワード | argon2 でハッシュ化。ログイン失敗の応答を、メール・パスワードのどちらの誤りでも同じにし、処理時間もそろえる |
| CSRF | SameSite Cookie + 書き込みAPIでの Origin ヘッダー検証 |
| XSS | React の自動エスケープ。`dangerouslySetInnerHTML` を使わない。CSP を設定 |
| 認可 | 編集・削除は、必ずサーバー側で「本人か」を確認(フロントの表示だけに頼らない) |
| SQL | Prisma のパラメータ化クエリ。検索の `LIKE` は、ワイルドカード文字をエスケープ |
| アップロード | 署名つきPOSTで、サイズ(5MB)・種類・保存先キーを固定。保存後に、サーバー側でも、本人のファイルか・大きさ・形式を再確認 |
| ヘッダー | CSP、HSTS、`X-Frame-Options`、`nosniff`、`Referrer-Policy`、`Permissions-Policy`。`X-Powered-By` は出さない |
| ログ | 構造化JSON。パスワード・トークン・Cookie・メールアドレスは出さない |
| 秘密情報 | 環境変数 / SSM Parameter Store。Git には入れない。AWS からの S3 アクセスは IAM ロール(鍵を持たない) |

詳細: [認証フロー設計](docs/auth-flow.md) / [ログ・監視の設計](docs/logging-design.md)

## ローカルでの動かし方

必要なもの: Node.js 26、Docker

```bash
cd app
cp .env.example .env          # パスワードや鍵を、自分の値に変更する(JWTの鍵は `openssl rand -hex 32`)
npm install
npm run db:up                 # PostgreSQL と、写真の保存先(RustFS)を起動
npx prisma migrate deploy     # テーブルの作成(地方・都道府県の初期データも入る)
npm run dev                   # http://localhost:3000
```

## テスト・品質チェック

```bash
cd app
npm run lint                  # コードの検査
npx tsc --noEmit              # 型チェック
npm test                      # 単体・APIテスト(テスト用DB tabilog_test を自動で作る)
npm run e2e                   # E2Eテスト(初回のみ: npx playwright install chromium)
npm run perf:seed && npm run perf   # 簡易パフォーマンステスト(下記)
```

| 種類 | 内容 |
|---|---|
| 単体・API(284件) | 認証・認可(他人の投稿・コメントを変更できない)を中心に、投稿・写真・いいね・コメント・フォロー・検索・ログ・セキュリティヘッダーを、テストを先に書いて(TDD)実装 |
| E2E(5本) | 登録 → ログアウト → ログイン → 投稿 → タイムライン → いいね → コメント。セキュリティヘッダーと、CSP違反が起きないことも確認。スマホの狭い画面でヘッダーのボタンが折り返さないこと、存在しないアドレスで404の案内が出ることも確認。本番と同じ「ビルドして起動」の状態で実行 |
| パフォーマンス | 投稿500件・ユーザー50人のデータに、同時50接続×各500リクエスト |
| CI | プッシュ・PRごとに GitHub Actions で、リント・型チェック・単体テスト・ビルド・E2E・Dockerビルド・Terraformの書式/構文チェックを自動実行 |

### パフォーマンステストの結果(手元のPC・本番ビルド・DBも同じPC)

| シナリオ | 失敗 | req/秒 | p50 | p95 |
|---|---|---|---|---|
| タイムライン取得(20件) | 0 | 177 | 272ms | 336ms |
| タイムライン2ページ目 | 0 | 185 | 262ms | 308ms |
| キーワード検索 | 0 | 176 | 278ms | 354ms |
| 都道府県で絞り込み | 0 | 303 | 164ms | 183ms |
| 投稿詳細 | 0 | 840 | 59ms | 70ms |
| コメント一覧 | 0 | 1478 | 32ms | 47ms |
| トップページ(HTML) | 0 | 3227 | 14ms | 25ms |

基準は「失敗0件・p95が500ms以内」で、すべて満たしました。
AWS(小さなEC2 + RDS)では、公開サイトを偽データで汚さないよう、同じ負荷テストはしていません。
代わりに、手元のMacから本番(東京)へ、読み取りの応答時間を20回ずつ測りました。トップページ・投稿一覧API・検索は、中央値で約90〜120ms(ほとんどがMacから東京までの通信時間)でした。

## ディレクトリ

```
app/      Next.js のアプリ本体(src/ 画面・API・業務ロジック、tests/ 単体・APIテスト、e2e/ E2Eテスト、prisma/ スキーマ)
infra/    Terraform(ネットワーク、EC2、RDS、S3、ECR、IAM、CloudWatch)
docs/     設計書(要件定義、技術スタック、DB、画面遷移、API、認証フロー、ログ・監視)
```

## 設計書

| 文書 | 内容 |
|---|---|
| [requirements.md](docs/requirements.md) | 要件定義(機能、非機能要件、開発の流れ) |
| [tech-stack.md](docs/tech-stack.md) | 技術スタックと選定理由、AWS構成 |
| [db-design.md](docs/db-design.md) | DB設計(ER図、制約、インデックス) |
| [screen-flow.md](docs/screen-flow.md) | 画面遷移 |
| [api-design.md](docs/api-design.md) | API一覧、入力の制限、エラーの形 |
| [auth-flow.md](docs/auth-flow.md) | 認証フロー、セキュリティ |
| [logging-design.md](docs/logging-design.md) | ログ・監視 |

## 今後

- 独自ドメインの取得(現在は sslip.io の名前)
- 使われなかったアップロード画像の自動削除(S3 のライフサイクル設定)
