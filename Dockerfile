# Chai Shop container for Cloud Run. Small, non-root, no secrets.
#
# In CI the build context is the approved release artefact, unpacked (package/ from
# release/chai-shop.tgz), so the image holds exactly the bytes the spoken go was bound to.
# This Dockerfile is itself inside that artefact (tools/pack-artefact.js includes it).
FROM node:22-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a

WORKDIR /app

# Dependencies first. --ignore-scripts: no install script runs in the image build either.
COPY package.json package-lock.json ./
COPY vendor/ ./vendor/
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force

COPY src/ ./src/
COPY public/ ./public/
COPY config/ ./config/

# The approved digest, baked in at build time and served at /version (the app never reads env).
ARG SHIPGATE_DIGEST=unknown
RUN printf '{"service":"chai-shop","digest":"%s"}\n' "$SHIPGATE_DIGEST" > version.json

USER node
EXPOSE 8080
# Fixed port 8080 (Cloud Run's default) and all interfaces, from the command line.
CMD ["node", "src/server.js", "8080", "0.0.0.0"]
