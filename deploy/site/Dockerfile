# ============================================================
# File:        Dockerfile
# Path:        deploy/site/Dockerfile
# Project:     Seasonal Entertainment
# Description: The site's production image: the built client and the Node server in one
#              process (docs/ARCHITECTURE.md), run as the unprivileged "node" user. Multi-stage:
#              the build stage installs everything and builds the client; the runtime stage
#              gets only production dependencies, the server, the shared code, the built client
#              and the operations scripts (backup, restore, first admin). Base image pinned by
#              digest. Build from the repository root: docker build -f deploy/site/Dockerfile
#              --build-arg COMMIT_SHA=$(git rev-parse HEAD) . (docs/DEPLOYMENT.md). The commit
#              goes into the built client too (client/vite.config.js), so an open page can tell
#              that the site was updated. CI builds it on every pull request.
#              Three choices against the image findings of nightly run 48279078369 (decided
#              2026-12-09): the base image is the newest node 24 bookworm-slim, pinned by
#              digest; the runtime stage runs `apt-get upgrade`; npm, npx and corepack are
#              removed from the runtime stage (nothing in the container runs them).
# ============================================================

# The registry: Docker Hub on a server; the GitHub workflows set a mirror of it (their runners
# share addresses and hit its anonymous pull limit, decided 2026-12-16).
ARG SE_IMAGE_REGISTRY=docker.io

# node 24 on Debian 12 (glibc: the prebuilt better-sqlite3, bcrypt and sharp binaries
# fit), pinned by digest so a moved tag cannot change the image. The exact version stands in
# the line below alone: Renovate moves it there.
ARG NODE_IMAGE=${SE_IMAGE_REGISTRY}/library/node:24.24.0-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8

FROM ${NODE_IMAGE} AS build
WORKDIR /app
# Native modules build from source only if no prebuilt binary fits; then these are needed.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
# Manifests first: the dependency layer is reused while only code changes.
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci
COPY shared shared
COPY server server
COPY client client
COPY scripts/backup.mjs scripts/restore.mjs scripts/bootstrap-admin.mjs scripts/
# The client is built with the commit /api/health will report (.git is not in the build
# context); declared only here, so the dependency layers above stay cached across commits.
ARG COMMIT_SHA=unknown
# Then only what runs stays: production dependencies, no tests.
RUN npm run build && npm prune --omit=dev && rm -rf server/test shared/*.test.js

FROM ${NODE_IMAGE} AS runtime
ARG COMMIT_SHA=unknown
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3800 \
    DATABASE_PATH=/data/seasonal.db \
    MEDIA_DIR=/data/media \
    BACKUP_DIR=/backups \
    COMMIT_SHA=${COMMIT_SHA}
WORKDIR /app
# Debian's fixed packages (util-linux, libc6, libpam, libzstd1, zlib1g where a fix exists)
# come in with an upgrade, since the base image's digest is older than the security archive.
# npm, npx and corepack go: the runtime starts only `node` (CMD, HEALTHCHECK), and npm's
# bundled tar carried 22 HIGH findings (nightly run 48279078369).
RUN apt-get update \
  && apt-get upgrade -y --no-install-recommends \
  && rm -rf /var/lib/apt/lists/* \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
    /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/shared shared
COPY --from=build /app/server server
COPY --from=build /app/client/dist client/dist
COPY --from=build /app/scripts scripts
# The data and backup folders belong to the unprivileged user; volumes mount over them.
RUN mkdir -p /data /backups && chown node:node /data /backups
USER node
VOLUME ["/data", "/backups"]
EXPOSE 3800
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3800/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server/src/index.js"]
