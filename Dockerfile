# ---- Залежності (усі, включно з dev) ----
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# --ignore-scripts: better-sqlite3 13 постачає готові бінарники (prebuilds/) і позначений "gypfile": false,
# але npm бере метадані з lock-файлу без цієї позначки й намагається компілювати модуль (у slim немає Python).
# Іншим залежностям на Linux install-скрипти не потрібні (у lock-файлі скрипт лише в fsevents для macOS).
RUN npm ci --ignore-scripts --no-audit --no-fund

# ---- Перевірка: docker build --target test . ----
FROM deps AS test
ENV NODE_ENV=test
COPY . .
RUN npm run lint && npm test

# ---- Збирання фронтенду (Svelte + Tailwind/Flowbite) ----
FROM deps AS build
COPY vite.config.js ./
COPY web ./web
RUN npm run build

# ---- Лише production-залежності ----
FROM deps AS prod-deps
RUN npm prune --omit=dev

# ---- Робочий образ ----
FROM node:22-slim
ENV NODE_ENV=production DATA_DIR=/data PORT=8000
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json server.js ./
COPY fonts ./fonts
COPY src ./src
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://localhost:8000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# node напряму (не npm start), щоб SIGTERM доходив до процесу і спрацьовувала коректна зупинка
CMD ["node", "server.js"]
