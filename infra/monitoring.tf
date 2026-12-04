# ログの集約(CloudWatch Logs)と、簡単な監視・通知

variable "alert_email" {
  description = "アラームの通知先メールアドレス(terraform.tfvars に書く。コードには書かない)"
  type        = string
}

variable "log_retention_days" {
  description = "ログを残す日数(長く残すほど、費用がかかる)"
  type        = number
  default     = 14
}

# アプリのログ(1行1件のJSON)の置き場所
resource "aws_cloudwatch_log_group" "app" {
  name              = "/${var.project}/app"
  retention_in_days = var.log_retention_days
}

# 通知(メール)
resource "aws_sns_topic" "alerts" {
  name = "${var.project}-alerts"
}

resource "aws_sns_topic_subscription" "email" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email # 作成後、届く確認メールのリンクを押すと有効になる
}

# --- ログから数を数える(メトリクスフィルター) ---

# サーバーエラー(level が error のログ)
resource "aws_cloudwatch_log_metric_filter" "errors" {
  name           = "${var.project}-errors"
  log_group_name = aws_cloudwatch_log_group.app.name
  pattern        = "{ $.level = \"error\" }"

  metric_transformation {
    name          = "AppErrors"
    namespace     = var.project
    value         = "1"
    default_value = "0"
  }
}

# ログインの失敗(総当たり攻撃の兆候を見る)
resource "aws_cloudwatch_log_metric_filter" "login_failed" {
  name           = "${var.project}-login-failed"
  log_group_name = aws_cloudwatch_log_group.app.name
  pattern        = "{ $.event = \"auth.login_failed\" }"

  metric_transformation {
    name          = "LoginFailed"
    namespace     = var.project
    value         = "1"
    default_value = "0"
  }
}

# 使用済みリフレッシュトークンの再利用(トークンが盗まれた可能性)
resource "aws_cloudwatch_log_metric_filter" "token_reuse" {
  name           = "${var.project}-token-reuse"
  log_group_name = aws_cloudwatch_log_group.app.name
  pattern        = "{ $.event = \"auth.token_reuse_detected\" }"

  metric_transformation {
    name          = "TokenReuse"
    namespace     = var.project
    value         = "1"
    default_value = "0"
  }
}

# --- アラーム(しきい値を超えたら、メールで通知) ---

resource "aws_cloudwatch_metric_alarm" "errors" {
  alarm_name          = "${var.project}-errors"
  alarm_description   = "サーバーエラーが、5分間に3件以上"
  namespace           = var.project
  metric_name         = "AppErrors"
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 3
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alerts.arn]
}

resource "aws_cloudwatch_metric_alarm" "login_failed" {
  alarm_name          = "${var.project}-login-failed"
  alarm_description   = "ログインの失敗が、5分間に20件以上(総当たり攻撃の可能性)"
  namespace           = var.project
  metric_name         = "LoginFailed"
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 20
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alerts.arn]
}

resource "aws_cloudwatch_metric_alarm" "token_reuse" {
  alarm_name          = "${var.project}-token-reuse"
  alarm_description   = "使用済みのリフレッシュトークンが再利用された(盗まれた可能性)"
  namespace           = var.project
  metric_name         = "TokenReuse"
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alerts.arn]
}

# サーバー自体の異常(EC2のステータスチェックの失敗)
resource "aws_cloudwatch_metric_alarm" "ec2_status" {
  alarm_name          = "${var.project}-ec2-status"
  alarm_description   = "EC2のステータスチェックが失敗(サーバーが応答していない可能性)"
  namespace           = "AWS/EC2"
  metric_name         = "StatusCheckFailed"
  dimensions          = { InstanceId = aws_instance.web.id }
  statistic           = "Maximum"
  period              = 300
  evaluation_periods  = 2
  threshold           = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alerts.arn]
}
