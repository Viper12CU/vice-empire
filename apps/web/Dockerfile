# ---------- build ----------
FROM node:24-alpine AS build
WORKDIR /repo
COPY package.json ./
COPY packages ./packages
COPY apps/web ./apps/web
RUN npm install --no-audit --no-fund
RUN npm run build -w @vice-empire/game-config
RUN npm run build -w web

# ---------- runtime: nginx sirve la SPA y proxya /api a la API ----------
FROM nginx:alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 80
