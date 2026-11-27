#!/usr/bin/env sh
set -eu
docker compose pull
docker compose up -d --remove-orphans
./scripts/health-check.sh
