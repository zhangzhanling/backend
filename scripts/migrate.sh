#!/usr/bin/env bash
# migrate.sh — node-pg-migrate 封装：凭据从 ~/.pgpass 提取，不进仓库、不进 shell 历史
# 用法： bash scripts/migrate.sh up | down | redo <name> | create <name>
set -euo pipefail
cd "$(dirname "$0")/.."

ACTION="${1:-up}"
PW="$(awk -F: '$1=="localhost"||$1=="127.0.0.1"||$1=="*"{print $5; exit}' "$HOME/.pgpass")"
export DATABASE_URL="postgres://postgres:${PW}@localhost:5432/knowledge_base"
export PATH="$PATH:/d/soft/PostgreSQL18/bin"

if [ "$ACTION" = "create" ]; then
  shift
  npx node-pg-migrate create "$@"
else
  npx node-pg-migrate "$ACTION" "${@:2}"
fi
