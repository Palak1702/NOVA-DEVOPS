#!/usr/bin/env sh
set -eu

version="${1:?Usage: ./scripts/deploy.sh <version> [inject-health-failure:true|false]}"
inject_failure="${2:-false}"
state_dir=".nova"
state_file="$state_dir/current_api_tag"

case "$inject_failure" in true|false) ;; *) echo "inject-health-failure must be true or false" >&2; exit 2;; esac

mkdir -p "$state_dir"
previous_tag=""
[ -f "$state_file" ] && previous_tag=$(cat "$state_file")

record_deployment() {
  tag="$1"
  status="$2"
  docker compose exec -T -e NOVA_DEPLOY_VERSION="$tag" -e NOVA_DEPLOY_STATUS="$status" api \
    python -c 'import json, os, urllib.request; req=urllib.request.Request("http://localhost:8000/api/deployments", data=json.dumps({"version": os.environ["NOVA_DEPLOY_VERSION"], "status": os.environ["NOVA_DEPLOY_STATUS"]}).encode(), headers={"Content-Type": "application/json"}, method="POST"); urllib.request.urlopen(req).read()' >/dev/null
}

wait_for_api() {
  attempt=1
  while [ "$attempt" -le 18 ]; do
    if ./scripts/health-check.sh api >/dev/null 2>&1; then return 0; fi
    sleep 5
    attempt=$((attempt + 1))
  done
  return 1
}

echo "Building API release $version"
docker build --tag "nova-api:$version" ./backend
echo "Deploying API release $version"
NOVA_API_TAG="$version" NOVA_FAIL_HEALTH="$inject_failure" docker compose up -d --no-deps --force-recreate api

if wait_for_api; then
  record_deployment "$version" "succeeded"
  printf '%s\n' "$version" > "$state_file"
  echo "Release $version is healthy."
  exit 0
fi

record_deployment "$version" "failed" || true
if [ -z "$previous_tag" ]; then
  echo "Release $version failed and no prior verified API release is recorded." >&2
  exit 1
fi

echo "Release $version failed health checks; rolling back to $previous_tag"
NOVA_API_TAG="$previous_tag" NOVA_FAIL_HEALTH=false docker compose up -d --no-deps --force-recreate api
if ! wait_for_api; then
  echo "Rollback to $previous_tag did not become healthy." >&2
  exit 1
fi
record_deployment "$previous_tag" "rolled_back"
printf '%s\n' "$previous_tag" > "$state_file"
echo "Rollback verified: $previous_tag is healthy."
