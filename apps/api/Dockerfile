# ---------- build ----------
FROM node:24-alpine AS build
WORKDIR /repo
COPY package.json ./
COPY packages ./packages
COPY apps/api ./apps/api
RUN npm install --no-audit --no-fund
RUN npm run build -w @vice-empire/game-config
RUN npx --prefix apps/api prisma generate --schema apps/api/prisma/schema.prisma
RUN npm run build -w api

# ---------- runtime ----------
FROM node:24-alpine
WORKDIR /repo/apps/api
ENV NODE_ENV=production
COPY --from=build /repo/node_modules /repo/node_modules
COPY --from=build /repo/packages /repo/packages
COPY --from=build /repo/apps/api/dist ./dist
COPY --from=build /repo/apps/api/prisma ./prisma
COPY --from=build /repo/apps/api/package.json ./package.json
EXPOSE 3000
# Arranque: aplica las migraciones versionadas pendientes y luego la API.
# Los cambios de esquema se generan en desarrollo con `prisma migrate dev`
# y se versionan en prisma/migrations (nunca db push en producción).
CMD ["sh", "-c", "npx prisma migrate deploy --schema prisma/schema.prisma && node dist/main.js"]
