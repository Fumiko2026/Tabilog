# TripCard 本番用コンテナ(複数段階でビルドして、最終イメージを小さくする)
# 開発(ローカル)と同じNode.jsの大きな版にそろえる
FROM node:26-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# 1. 依存パッケージを入れる
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# 2. ビルドする(Prismaクライアントの生成を含む)
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build

# 3. DBのマイグレーション用(本番のDBにテーブルを作る・更新するときだけ使う)
#    docker build --target migrate ...
FROM build AS migrate
# Prismaのマイグレーション用エンジンに必要
RUN apt-get update -y \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*
CMD ["npx", "prisma", "migrate", "deploy"]

# 4. アプリ本体(最終イメージ)
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# root以外のユーザーで動かす(万一侵入されたときの被害を小さくする)
RUN useradd --system --uid 1001 --user-group nextjs
COPY --from=build --chown=nextjs:nextjs /app/public ./public
COPY --from=build --chown=nextjs:nextjs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nextjs /app/.next/static ./.next/static
# RDS(AWSのDB)の身元を検証するための証明書。本番では、これを使って暗号化接続する
COPY --chown=nextjs:nextjs certs/rds-global-bundle.pem ./certs/rds-global-bundle.pem
ENV DATABASE_SSL_CA_PATH=/app/certs/rds-global-bundle.pem
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
