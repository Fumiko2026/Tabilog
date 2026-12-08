
# ログ・監視の設計

要件(requirements.md「ログ・監視」)を、どう実現するかをまとめる。

## 1. ログの形

標準出力に、**1行1件のJSON**で出す(`app/src/lib/logger.ts`)。AWSでは、Dockerの `awslogs` ドライバーが、CloudWatch Logs(`/tabilog/app`、14日間保存)へ送る。

```json
{"time":"2026-12-05T06:25:00.123Z","level":"warn","event":"auth.login_failed","requestId":"6b1f…","userId":"…"}
```

| 項目 | 内容 |
|---|---|
| `time` / `level` / `event` | 時刻、`info` `warn` `error`、「何が起きたか」を表す名前(`auth.login_failed` など) |
| `requestId` | 1回のリクエストごとのID。同じリクエストのログを、まとめて追える。レスポンスの `x-request-id` にも付く |
| `userId` | ログイン中なら、そのユーザーのID |

`LOG_LEVEL`(`info` / `warn` / `error` / `silent`)で、出す量を変えられる。

## 2. 何を残すか

| event | level | 内容 |
|---|---|---|
| `http.request` | info(4xxは warn、5xxは error) | API1回ごとに1行。method、path、status、durationMs |
| `http.unhandled_error` | error | 想定外の例外(名前とメッセージだけ) |
| `auth.registered` | info | 新規登録(userId) |
| `auth.login_succeeded` | info | ログイン成功(userId) |
| `auth.login_failed` | warn | ログイン失敗(誰がかは残さない) |
| `auth.refresh_rejected` | warn | トークン更新の失敗(理由つき) |
| `auth.token_reuse_detected` | warn | 使用済みトークンの再利用(盗まれた可能性) |
| `storage.delete_failed` | error | 写真ファイルの削除の失敗 |

## 3. 出さないもの(個人情報・秘密情報)

- **項目名で伏せる**: 名前に `password` `token` `cookie` `authorization` `secret` `email` `credential` を含む項目は、値を `[redacted]` にする(入れ子も)。
- **文字列の中のメールアドレス**は、`[email]` に置き換える(エラーメッセージに混ざる場合に備える)。
- 文字列は300字で切り詰める。エラーは、名前とメッセージだけ(スタックは出さない)。
- **クエリ文字列・リクエスト本文は、残さない**(検索キーワードやコメントなどを、ログに入れない)。
- 呼び出し側が付けた `x-request-id` は、英数字・`-`・`_` の64字以内のときだけ引き継ぐ(ログの偽造を防ぐ)。
- ログイン失敗には、メールアドレスを残さない。件数・時刻・requestIdだけで、攻撃の兆候を見る。

テスト: `tests/lib/logger.test.ts`、`tests/api/logging.test.ts`

## 4. 監視と通知(`infra/monitoring.tf`)

ログのJSONから、CloudWatchの「メトリクスフィルター」で件数を数え、しきい値を超えたらメールで通知する(SNS)。

| アラーム | 条件(5分間) | 意味 |
|---|---|---|
| errors | サーバーエラー(level=error)が3件以上 | アプリの不具合・DB障害など |
| login-failed | ログイン失敗が20件以上 | 総当たり攻撃の可能性 |
| token-reuse | トークン再利用が1件以上 | トークンが盗まれた可能性 |
| ec2-status | EC2のステータスチェックが失敗 | サーバーが応答していない |

費用の予算アラートは、AWS Budgets(設定済み)。

通知先のメールは `infra/terraform.tfvars` の `alert_email` に書く(Gitには入れない)。作成後に届く確認メールのリンクを押すと、通知が有効になる。

## 5. 今後(やらないこと)

- ダッシュボード、トレーシング、外部の監視サービスは、規模に対して大きいので、やらない。
- ログの分析は、必要になったら CloudWatch Logs Insights(例: `filter event = "auth.login_failed" | stats count() by bin(5m)`)で行う。
