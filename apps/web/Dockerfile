FROM node:20-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

COPY package.json pnpm-workspace.yaml ./
COPY apps/web/package.json ./apps/web/
COPY packages/mcp-server/package.json ./packages/mcp-server/
RUN pnpm install

COPY apps/web ./apps/web
COPY packages/mcp-server ./packages/mcp-server
RUN pnpm --filter @opspilot/web build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
COPY --from=builder /app ./
EXPOSE 3000
CMD ["pnpm", "--filter", "@opspilot/web", "start"]
