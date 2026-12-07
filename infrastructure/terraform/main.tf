resource "aws_instance" "nova" {
  ami                    = var.ami_id
  instance_type          = var.instance_type
  key_name               = var.key_name
  vpc_security_group_ids = [aws_security_group.nova.id]

  tags = {
    Name = "nova-devops-platform"
  }
}
