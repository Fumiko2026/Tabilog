# 写真・動画の保存先(S3)と、アプリのDockerイメージの保存先(ECR)

resource "random_id" "bucket_suffix" {
  byte_length = 4
}

resource "aws_s3_bucket" "media" {
  bucket        = "${var.project}-media-${random_id.bucket_suffix.hex}"
  force_destroy = true # 開発用: 中身があっても destroy で消せる
}

# 公開を、すべて禁止する(写真は、期限付きURLでだけ見せる)
resource "aws_s3_bucket_public_access_block" "media" {
  bucket                  = aws_s3_bucket.media.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "media" {
  bucket = aws_s3_bucket.media.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# ブラウザから直接アップロードするための設定。自分のサイトからだけ許可する
resource "aws_s3_bucket_cors_configuration" "media" {
  bucket = aws_s3_bucket.media.id

  cors_rule {
    allowed_origins = ["https://${local.site_host}"]
    allowed_methods = ["POST", "GET"] # アップロードは、署名つきのPOSTで行う
    allowed_headers = ["*"]
    max_age_seconds = 3000
  }
}

# 途中で止まったアップロードの残りは、1日で自動的に消す
resource "aws_s3_bucket_lifecycle_configuration" "media" {
  bucket = aws_s3_bucket.media.id

  rule {
    id     = "abort-incomplete-multipart"
    status = "Enabled"

    filter {}

    abort_incomplete_multipart_upload {
      days_after_initiation = 1
    }
  }
}

resource "aws_ecr_repository" "app" {
  name                 = "${var.project}-app"
  image_tag_mutability = "MUTABLE"
  force_delete         = true # 開発用: イメージがあっても destroy で消せる

  image_scanning_configuration {
    scan_on_push = true # 既知の脆弱性を、プッシュ時に自動で調べる
  }
}

# 古いイメージ(タグなし)は、積み重ならないよう自動で消す
resource "aws_ecr_lifecycle_policy" "app" {
  repository = aws_ecr_repository.app.name

  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "タグのないイメージは、1日後に削除"
      selection = {
        tagStatus   = "untagged"
        countType   = "sinceImagePushed"
        countUnit   = "days"
        countNumber = 1
      }
      action = { type = "expire" }
    }]
  })
}
