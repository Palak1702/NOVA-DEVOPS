#!/usr/bin/env sh
set -eu
url="${1:-http://localhost:8080/health}"
response=$(curl --fail --silent --show-error "$url")
printf '%s\n' "$response"
