# The two parts of Juanderer, built as they run in production:
#   server: the gateway and every service in one Node process (backend/src/main.ts)
#   web:    the built frontend, served by nginx, which forwards /api/* to the server
# Used by docker-compose.yml: `docker compose up --build`.

FROM node:24-slim AS deps
WORKDIR /app
# mobile/ is left out on purpose: npm skips a workspace whose folder is missing,
# so the images do not carry Expo and React Native.
# Manifests first: the slow `npm ci` layer is reused until a dependency changes
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
COPY backend/package.json backend/
COPY shared/package.json shared/
COPY rules/package.json rules/
RUN npm ci --no-audit --no-fund

FROM deps AS server
COPY shared shared
COPY rules rules
COPY backend backend
ENV NODE_ENV=production
# Where the setup container keeps the downloaded SRD files (a volume in docker-compose.yml).
# Created here so that the volume belongs to the node user, who can write the download.
RUN mkdir /srd-cache && chown node:node /srd-cache
WORKDIR /app/backend
USER node
EXPOSE 3000
# The backend has no compile step: tsx runs the TypeScript directly, as in development
CMD ["node", "--import", "tsx", "src/main.ts"]

FROM deps AS web-build
COPY shared shared
COPY rules rules
COPY frontend frontend
RUN npm run build -w frontend

FROM nginx:stable-alpine AS web
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web-build /app/frontend/dist /usr/share/nginx/html
