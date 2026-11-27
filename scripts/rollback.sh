#!/usr/bin/env sh
set -eu

previous_tag="${1:?Usage: ./scripts/rollback.sh <previous-api-image-tag>}"
if ! docker image inspect "nova-api:$previous_tag" >/dev/null 2>&1; then
  echo "Local API image nova-api:$previous_tag does not exist." >&2
  exit 1
fi

NOVA_API_TAG="$previous_tag" NOVA_FAIL_HEALTH=false docker compose up -d --no-deps --force-recreate api
./scripts/health-check.sh api
mkdir -p .nova
printf '%s\n' "$previous_tag" > .nova/current_api_tag
echo "Manual rollback to $previous_tag verified."
