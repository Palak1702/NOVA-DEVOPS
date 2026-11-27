#!/usr/bin/env sh
set -eu
previous_tag="${1:?Usage: ./scripts/rollback.sh <previous-image-tag>}"
export NOVA_IMAGE_TAG="$previous_tag"
docker compose up -d --no-deps api frontend nginx
./scripts/health-check.sh
