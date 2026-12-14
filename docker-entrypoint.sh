#!/bin/sh
# Chạy migration trước, lỗi thì dừng (container restart, deploy-app.sh thấy không khỏe và rollback).
set -e
if [ "${SKIP_MIGRATIONS:-false}" != "true" ]; then
  node scripts/migrate.mjs
fi
exec "$@"
