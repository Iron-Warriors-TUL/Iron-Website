FROM node:24-alpine AS base
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@12.3.4 --activate

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# Build nie łączy się z bazą (IW_BUILD_WITHOUT_DB, zob. lib/cms-cache.ts), więc obraz można
# zbudować bez działającego PostgreSQL. Strony publiczne (ISR) prerenderowane z danymi
# zastępczymi są usuwane z wyniku buildu: każda powstaje z bazy przy pierwszym żądaniu.
FROM deps AS builder
COPY . .
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    IW_BUILD_WITHOUT_DB=1 \
    BETTER_AUTH_URL=http://localhost:3000 \
    BETTER_AUTH_SECRET=build-only-secret-not-used-at-runtime-0123456789 \
    DATABASE_URL=postgresql://build:build@127.0.0.1:1/build
RUN pnpm build && node scripts/drop-build-prerender.mjs

FROM base AS runner
# Postery filmów w tle (lib/video-poster.ts): ffmpeg wycina pierwszą klatkę, yt-dlp podaje
# adres strumienia YouTube. Wersja yt-dlp jest przypięta, a plik sprawdzany sumą SHA-256,
# żeby podmieniony plik z sieci nigdy nie trafił do obrazu. YouTube często zmienia API:
# przy problemach z posterami podbij YTDLP_VERSION i sumy (plik SHA2-256SUMS z wydania
# na https://github.com/yt-dlp/yt-dlp/releases) i przebuduj obraz.
ARG TARGETARCH
ARG YTDLP_VERSION=2026.12.06
ARG YTDLP_SHA256_AMD64=de21a46c4d117fcf3f5385772a25e906923718a0d9540a5826abb8c77eeead80
ARG YTDLP_SHA256_ARM64=cec99908fc61561d909a8b36fba78c089eb95594ffb23d58778378526e76ff47
RUN set -eu; \
    case "${TARGETARCH:-amd64}" in \
      amd64) asset=yt-dlp_musllinux; sum="$YTDLP_SHA256_AMD64" ;; \
      arm64) asset=yt-dlp_musllinux_aarch64; sum="$YTDLP_SHA256_ARM64" ;; \
      *) echo "Nieobsługiwana architektura: $TARGETARCH" >&2; exit 1 ;; \
    esac; \
    apk add --no-cache ffmpeg; \
    wget -q -O /usr/local/bin/yt-dlp "https://github.com/yt-dlp/yt-dlp/releases/download/${YTDLP_VERSION}/${asset}"; \
    echo "${sum}  /usr/local/bin/yt-dlp" | sha256sum -c -; \
    chmod +x /usr/local/bin/yt-dlp
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# Tylko zależności produkcyjne — bez TypeScript, ESLint, Tailwind i narzędzi dev.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --prod && pnpm store prune

COPY --from=builder --chown=node:node /app/.next ./.next
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/next.config.mjs ./next.config.mjs
COPY --from=builder --chown=node:node /app/scripts ./scripts
COPY --from=builder --chown=node:node /app/db ./db
# .next/cache: punkt montowania wolumenu z cache obrazów i danych (docker-compose.yml).
# .next/server/route-cache: gotowe strony ISR (w docker-compose.yml tmpfs, bo reszta jest tylko do odczytu).
RUN mkdir -p public/uploads .next/cache .next/server/route-cache \
    && chown -R node:node public/uploads .next/cache .next/server/route-cache

USER node
EXPOSE 3000

# Migracje, seed i tłumaczenia z repozytorium (db/translations.json) muszą poprzedzić start.
# Bootstrap admina i import tłumaczeń są idempotentne.
CMD ["sh", "-c", "node scripts/migrate.mjs && node scripts/seed-if-empty.mjs && node scripts/import-translations.mjs && node scripts/create-account.mjs --from-env && node node_modules/next/dist/bin/next start"]
