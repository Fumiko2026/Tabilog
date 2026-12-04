# セキュリティグループ: 「どこからどの通信を通すか」のルール。書いていない通信は、通さない

resource "aws_security_group" "web" {
  name        = "${var.project}-web"
  description = "Web server (HTTP/HTTPS from anywhere)"
  vpc_id      = aws_vpc.main.id

  tags = { Name = "${var.project}-web" }
}

resource "aws_vpc_security_group_ingress_rule" "web_http" {
  security_group_id = aws_security_group.web.id
  description       = "HTTP (HTTPSへの転送と証明書の取得に使う)"
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
  cidr_ipv4         = "0.0.0.0/0"
}

resource "aws_vpc_security_group_ingress_rule" "web_https" {
  security_group_id = aws_security_group.web.id
  description       = "HTTPS"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
  cidr_ipv4         = "0.0.0.0/0"
}

# SSHのポート(22)は開けない。サーバーへの接続は、AWS Systems Manager経由で行う
resource "aws_vpc_security_group_egress_rule" "web_all" {
  security_group_id = aws_security_group.web.id
  description       = "外への通信はすべて許可(Dockerイメージの取得など)"
  ip_protocol       = "-1"
  cidr_ipv4         = "0.0.0.0/0"
}

resource "aws_security_group" "db" {
  name        = "${var.project}-db"
  description = "Database (PostgreSQL from web server only)"
  vpc_id      = aws_vpc.main.id

  tags = { Name = "${var.project}-db" }
}

resource "aws_vpc_security_group_ingress_rule" "db_from_web" {
  security_group_id            = aws_security_group.db.id
  description                  = "Webサーバーからだけ、PostgreSQLに接続できる"
  ip_protocol                  = "tcp"
  from_port                    = 5432
  to_port                      = 5432
  referenced_security_group_id = aws_security_group.web.id
}
