#!/usr/bin/env sh
set -eu

# The host socket GID is not fixed. Join its group at runtime, then execute
# ChaosLab as an unprivileged user. Socket access remains privileged; this
# container is enabled only through the explicit Compose chaos profile.
socket_gid="$(stat -c '%g' /var/run/docker.sock)"
socket_group="$(getent group "$socket_gid" | cut -d: -f1 || true)"
if [ -z "$socket_group" ]; then
  socket_group="dockerhost"
  groupadd --gid "$socket_gid" "$socket_group"
fi
usermod -aG "$socket_group" chaoslab

# Keep the socket-capable entrypoint narrowly scoped: ChaosLab accepts only
# its single, documented, reversible experiment action.
if [ "$#" -ne 1 ] || { [ "$1" != "stop_demo" ] && [ "$1" != "error_burst" ]; }; then
  echo "Usage: chaoslab {stop_demo|error_burst}" >&2
  exit 64
fi
exec su -s /bin/sh chaoslab -c 'exec python /app/runner.py stop_demo'
