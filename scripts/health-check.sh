#!/usr/bin/env sh
set -eu
service="${1:-api}"
container="nova-${service}-1"

status=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$container" 2>/dev/null || true)
if [ "$status" != "healthy" ] && [ "$status" != "running" ]; then
  printf '%s is not ready (status: %s)\n' "$container" "${status:-missing}" >&2
  exit 1
fi
printf '%s is %s\n' "$container" "$status"
