# Webサーバー(EC2)

# 最新のAmazon Linux 2023(ARM版)。AWSが公開している名前から、最新のAMIを取得する
data "aws_ssm_parameter" "al2023_arm64" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64"
}

# 固定の公開IPアドレス
resource "aws_eip" "web" {
  domain = "vpc"

  tags = { Name = "${var.project}-web" }
}

locals {
  # ドメインを持っていない間は sslip.io(IPアドレスをそのまま名前にしてくれる無料サービス)を使う
  # 例: 13.114.1.2 → 13-114-1-2.sslip.io
  site_host = "${replace(aws_eip.web.public_ip, ".", "-")}.sslip.io"

  deploy_script = templatefile("${path.module}/templates/deploy.sh.tftpl", {
    region            = var.aws_region
    repo_url          = aws_ecr_repository.app.repository_url
    registry_host     = split("/", aws_ecr_repository.app.repository_url)[0]
    db_password_param = aws_ssm_parameter.db_password.name
    jwt_access_param  = aws_ssm_parameter.jwt_access_secret.name
    jwt_refresh_param = aws_ssm_parameter.jwt_refresh_secret.name
    site_origin       = "https://${local.site_host}"
    db_user           = aws_db_instance.main.username
    db_host           = aws_db_instance.main.address
    db_name           = aws_db_instance.main.db_name
    bucket            = aws_s3_bucket.media.bucket
    log_group         = aws_cloudwatch_log_group.app.name
  })
}

resource "aws_instance" "web" {
  ami                    = data.aws_ssm_parameter.al2023_arm64.value
  instance_type          = var.instance_type
  subnet_id              = aws_subnet.public.id
  vpc_security_group_ids = [aws_security_group.web.id]
  iam_instance_profile   = aws_iam_instance_profile.web.name

  user_data = templatefile("${path.module}/templates/user_data.sh.tftpl", {
    site_host     = local.site_host
    deploy_script = local.deploy_script
  })
  user_data_replace_on_change = true

  # IMDSv2(より安全なメタデータの取得方式)を必須にする。
  # hop_limit=2 は、Dockerコンテナの中のアプリが、IAMロールの権限を使えるようにするため
  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 2
  }

  root_block_device {
    volume_size = 20
    volume_type = "gp3"
    encrypted   = true
  }

  tags = { Name = "${var.project}-web" }

  lifecycle {
    # AMIは新しい版が出るたびに変わる。そのたびにサーバーを作り直さないよう、変更を無視する
    ignore_changes = [ami]
  }
}

resource "aws_eip_association" "web" {
  instance_id   = aws_instance.web.id
  allocation_id = aws_eip.web.id
}
