-- Tłumaczenia strony publicznej (lib/i18n). Klucz: język + skrót SHA-256 polskiego tekstu
-- (akapitu treści z CMS albo stałego napisu strony). manual = poprawione ręcznie w panelu,
-- automat takiego tłumaczenia nie nadpisuje.
CREATE TABLE IF NOT EXISTS "translations" (
  "locale" TEXT NOT NULL,
  "source_hash" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "manual" BOOLEAN NOT NULL DEFAULT FALSE,
  "provider" TEXT,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("locale", "source_hash")
);
