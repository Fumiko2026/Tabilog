# データベース(RDS PostgreSQL)

# パスワードはTerraformが自動で作る(英数字のみ。URLに入れても壊れない)
resource "random_password" "db" {
  length  = 32
  special = false
}

# パスワードは、SSMパラメータストア(暗号化)に保存する。EC2が起動時に、ここから読む
resource "aws_ssm_parameter" "db_password" {
  name  = "/${var.project}/db/password"
  type  = "SecureString"
  value = random_password.db.result
}

# ログイン用トークンの署名の鍵(アクセス用とリフレッシュ用で別々)。Terraformが自動で作り、SSMに暗号化して保存する
resource "random_password" "jwt_access" {
  length  = 64
  special = false
}

resource "random_password" "jwt_refresh" {
  length  = 64
  special = false
}

resource "aws_ssm_parameter" "jwt_access_secret" {
  name  = "/${var.project}/jwt/access-secret"
  type  = "SecureString"
  value = random_password.jwt_access.result
}

resource "aws_ssm_parameter" "jwt_refresh_secret" {
  name  = "/${var.project}/jwt/refresh-secret"
  type  = "SecureString"
  value = random_password.jwt_refresh.result
}

resource "aws_db_subnet_group" "main" {
  name       = "${var.project}-db"
  subnet_ids = aws_subnet.private[*].id

  tags = { Name = "${var.project}-db" }
}

resource "aws_db_instance" "main" {
  identifier = "${var.project}-db"

  engine         = "postgres"
  engine_version = "17.12" # ローカル開発(Docker)と同じ17系
  instance_class = var.db_instance_class

  allocated_storage = var.db_allocated_storage
  storage_type      = "gp3"
  storage_encrypted = true

  db_name  = "tabilog"
  username = "tabilog"
  password = random_password.db.result

  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.db.id]
  publicly_accessible    = false # インターネットから直接つなげない
  multi_az               = false # 費用を抑えるため(本格運用なら true)

  backup_retention_period    = var.db_backup_retention_days
  auto_minor_version_upgrade = true
  apply_immediately          = true

  # 開発用の設定: destroy で消せるようにする。
  # 本格的に運用するなら、削除保護をオンにして、最終スナップショットも取る
  deletion_protection = false
  skip_final_snapshot = true

  tags = { Name = "${var.project}-db" }
}
