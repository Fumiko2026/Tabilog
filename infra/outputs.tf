output "site_url" {
  description = "公開URL(HTTPS)"
  value       = "https://${local.site_host}"
}

output "public_ip" {
  description = "WebサーバーのIPアドレス"
  value       = aws_eip.web.public_ip
}

output "instance_id" {
  description = "EC2のID(SSMでの接続に使う)"
  value       = aws_instance.web.id
}

output "ecr_repository_url" {
  description = "Dockerイメージの送り先"
  value       = aws_ecr_repository.app.repository_url
}

output "db_endpoint" {
  description = "RDSの接続先(VPCの内側からだけつながる)"
  value       = aws_db_instance.main.address
}

output "media_bucket" {
  description = "写真用のS3バケット"
  value       = aws_s3_bucket.media.bucket
}

output "connect_command" {
  description = "サーバーに接続するコマンド(SSH不要)"
  value       = "aws ssm start-session --profile ${var.aws_profile} --region ${var.aws_region} --target ${aws_instance.web.id}"
}
