FROM node:24-slim

# Install Chromium and publication-safe sans-serif / CJK fallback fonts for headless vector SVG/PDF/PNG rendering
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    fonts-liberation \
    fonts-dejavu-core \
    fonts-noto-cjk \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json LICENSE NOTICE TRADEMARKS.md ASSETS_COMPLIANCE.md README.md ./
COPY bin ./bin
COPY src ./src
COPY palettes ./palettes
COPY index ./index
COPY skills ./skills
COPY templates ./templates
COPY examples ./examples

RUN chmod +x /app/bin/biofig.mjs /app/src/mcp-server.mjs /app/src/http-server.mjs \
    && mkdir -p /data/cache /data/jobs \
    && chown -R node:node /app /data

USER node

ENV HOST=0.0.0.0 \
    PORT=3845 \
    CHROME=/usr/bin/chromium \
    BIO_VECTOR_CHROME_NO_SANDBOX=1 \
    BIO_VECTOR_HOME=/data/cache \
    BIO_VECTOR_JOBS_DIR=/data/jobs \
    NODE_USE_ENV_PROXY=1

EXPOSE 3845

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3845) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "--use-env-proxy", "/app/src/http-server.mjs"]
