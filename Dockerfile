# The files of the Web UI are the same for each architecture, so the build stage
# runs on the architecture of the builder.
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim@sha256:6c74791e557ce11fc957704f6d4fe134a7bc8d6f5ca4403205b2966bd488f6b3 AS build
WORKDIR /work
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.js ./
COPY src ./src
COPY public ./public
COPY scripts/*.mjs ./scripts/
ARG NAIM_WEB_UI_BASE_PATH=/
RUN NAIM_WEB_UI_BASE_PATH="${NAIM_WEB_UI_BASE_PATH}" npm run build

FROM caddy:2.10.2-alpine

COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /work/dist/ /srv/

EXPOSE 8080
