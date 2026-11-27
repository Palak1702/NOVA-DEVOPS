#!/usr/bin/env sh
set -eu

# Docker's socket GID is host-specific. Match it at runtime, then drop root
# before running the watchdog process.
socket_gid="$(stat -c '%g' /var/run/docker.sock)"
socket_group="$(getent group "$socket_gid" | cut -d: -f1 || true)"
if [ -z "$socket_group" ]; then
  socket_group="dockerhost"
  groupadd --gid "$socket_gid" "$socket_group"
fi
usermod -aG "$socket_group" watchdog
exec su -s /bin/sh watchdog -c 'exec python /app/monitor.py'
