variable "aws_region" {
  type    = string
  default = "ap-south-1"
}

variable "instance_type" {
  type    = string
  default = "t3.small"
}

variable "key_name" {
  type     = string
  nullable = false
}

variable "allowed_ssh_cidr" {
  type        = string
  description = "Your public IP/32 only"
}

variable "ami_id" {
  type        = string
  description = "Current Ubuntu 24.04 AMI ID for the selected region"
}
