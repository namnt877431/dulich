# syntax=docker/dockerfile:1
# Image chạy production của dulich: Next.js standalone + script migrate DB.
# Container khởi động: chạy db/migrations còn thiếu rồi mới mở server (docker-entrypoint.sh).
# Biến runtime (DATABASE_URL, SHARE_LINK_SECRET, VIETMAP_API_KEY, …) đọc từ .env trên server, KHÔNG build vào image.

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Không phải bí mật: domain công khai, dùng cho metadataBase / link chia sẻ.
ARG NEXT_PUBLIC_SITE_URL=https://dulich.23-132-252-126.sslip.io
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
COPY --from=build --chown=app:app /app/db/migrations ./db/migrations
COPY --from=build --chown=app:app /app/scripts/migrate.mjs ./scripts/migrate.mjs
# migrate.mjs import "postgres": chép chắc chắn, không phụ thuộc vào việc Next có trace gói này hay không.
COPY --from=build --chown=app:app /app/node_modules/postgres ./node_modules/postgres
COPY --chmod=755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
USER app
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=6 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "server.js"]
