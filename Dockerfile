# Clinicsy — one image for the web app, the e-mail worker and the init (migrate/seed) job.
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Edge middleware inlines these at build time — keep them equal to the runtime values.
ARG APP_URL=http://localhost:3000
ARG ROOT_DOMAIN=localhost
ENV APP_URL=$APP_URL ROOT_DOMAIN=$ROOT_DOMAIN
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
# Full node_modules: the worker and init job run TypeScript via tsx.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/package.json /app/next.config.ts /app/tsconfig.json ./
COPY --from=build /app/src ./src
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/db ./db
COPY --from=build /app/tests/helpers ./tests/helpers
USER node
EXPOSE 3000
CMD ["npx", "next", "start"]
