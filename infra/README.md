明日の# インフラ(Terraform)の使い方

AWSの構成をコードで管理する。構成の説明は [docs/tech-stack.md](../docs/tech-stack.md) を参照。

## 作るもの
VPC、EC2(Docker + Caddy)、RDS(PostgreSQL 17)、S3(写真用)、ECR(Dockerイメージ用)、IAM、セキュリティグループ。
費用の目安: つけっぱなしで月約36ドル、起動中は1時間あたり約0.05ドル(東京リージョン)。

## 準備(初回だけ)
1. AWSにログインする(ブラウザが開く。地域は `ap-northeast-1`)
   ```
   aws login --profile tabilog
   ```
2. `cd infra && terraform init`

## 作る(デプロイ)
```bash
# 1. AWSに作る(RDSの作成に10分ほどかかる)
cd infra
terraform plan        # 作る予定の一覧を確認する(料金なし)
terraform apply

# 2. アプリのDockerイメージを作って、ECRに送る(このMacはARMなので、そのままARM版になる)
cd ../app
docker build --target runner  -t tabilog-app:latest  .
docker build --target migrate -t tabilog-app:migrate .
REPO=$(cd ../infra && terraform output -raw ecr_repository_url)
aws ecr get-login-password --profile tabilog --region ap-northeast-1 \
  | docker login --username AWS --password-stdin "${REPO%%/*}"
docker tag tabilog-app:latest  "${REPO}:latest"  && docker push "${REPO}:latest"
docker tag tabilog-app:migrate "${REPO}:migrate" && docker push "${REPO}:migrate"

# 3. サーバーでデプロイ(DBのマイグレーション → アプリ起動 → HTTPS)
#    ※ apply の直後は、サーバーの準備(cloud-init)が終わるまで1〜2分待つ
INSTANCE=$(cd ../infra && terraform output -raw instance_id)
aws ssm send-command --profile tabilog --region ap-northeast-1 \
  --instance-ids "$INSTANCE" --document-name AWS-RunShellScript \
  --parameters 'commands=["/opt/tabilog/deploy.sh"]'

# 4. 確認
curl "$(cd ../infra && terraform output -raw site_url)/api/health"
```

## サーバーに入る(SSHは使わない)
```bash
$(cd infra && terraform output -raw connect_command)
```

## 消す(料金を止める)
```bash
cd infra && terraform destroy
```
DBの中身も消える(テーブルはマイグレーションで再作成される)。

## 気をつけること
- **`terraform.tfstate`(状態ファイル)にDBのパスワードが入る。** Gitには入れない(`.gitignore` 済み)。このPC以外では、作成・削除ができない
- ルールの `description` には日本語を使えない(AWSの制限)
- EC2の起動時の準備(user_data)を変えると、サーバーが作り直される。その際、HTTPSの証明書も取り直しになる(Let's Encryptには発行回数の制限がある)
- ドメインを取得したら、`compute.tf` の `site_host` を本物のドメインに切り替える
