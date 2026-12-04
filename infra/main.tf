provider "aws" {
  region  = var.aws_region
  profile = var.aws_profile

  # 作ったすべてのリソースに、自動でタグ(名札)を付ける。請求画面でも探しやすい
  default_tags {
    tags = {
      Project   = var.project
      ManagedBy = "terraform"
    }
  }
}

data "aws_availability_zones" "available" {
  state = "available"
}

data "aws_caller_identity" "current" {}
