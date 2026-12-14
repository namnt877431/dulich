#!/usr/bin/env bash
# Test chạy trong CI (job "test" của .github/workflows/ci.yml) trước khi build image.
#   1. Cài dependencies và kiểm tra kiểu TypeScript.
#   2. Chạy migration trên Postgres thật (2 lần: lần 2 phải không làm gì).
set -euo pipefail

npm ci --no-audit --no-fund
npx tsc --noEmit

PG_NAME="dulich-ci-pg-$$"
cleanup() { docker rm -f "$PG_NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT

docker run -d --name "$PG_NAME" -e POSTGRES_PASSWORD=ci -e POSTGRES_DB=dulich \
  -p 127.0.0.1:55432:5432 postgres:18-alpine >/dev/null
for _ in $(seq 1 30); do
  docker exec "$PG_NAME" pg_isready -h 127.0.0.1 -U postgres -d dulich >/dev/null 2>&1 && break
  sleep 1
done

export DATABASE_URL="postgres://postgres:ci@127.0.0.1:55432/dulich"
node scripts/migrate.mjs
node scripts/migrate.mjs | grep -q "DB đã mới nhất"
echo "ci-test: OK"
