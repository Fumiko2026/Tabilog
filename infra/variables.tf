variable "project" {
  description = "リソース名の先頭に付ける名前(前の講座のリソースと区別するため)"
  type        = string
  default     = "tabilog"
}

variable "aws_region" {
  description = "AWSの地域(東京)"
  type        = string
  default     = "ap-northeast-1"
}

variable "aws_profile" {
  description = "使うAWSプロファイル(aws login --profile tabilog で作ったもの)"
  type        = string
  default     = "tabilog"
}

variable "vpc_cidr" {
  description = "ネットワーク全体のIPアドレス範囲"
  type        = string
  default     = "10.0.0.0/16"
}

variable "instance_type" {
  description = "EC2のサイズ(ARM版。小さくて安い)"
  type        = string
  default     = "t4g.micro"
}

variable "db_instance_class" {
  description = "RDSのサイズ"
  type        = string
  default     = "db.t4g.micro"
}

variable "db_allocated_storage" {
  description = "RDSのディスク容量(GB)"
  type        = number
  default     = 20
}

variable "db_backup_retention_days" {
  description = "RDSの自動バックアップを残す日数"
  type        = number
  default     = 1
}
