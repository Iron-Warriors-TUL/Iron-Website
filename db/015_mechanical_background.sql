-- Tło Działu Mechanicznego: plik 20221223-115530_resize.jpg był ucięty (biały pas na dole
-- sekcji). Naprawiona wersja ma nową nazwę, żeby zoptymalizowane obrazy z cache
-- (/_next/image, 30 dni) nie pokazywały starej. Podmiana w treściach zapisanych w panelu.
-- Idempotentna: zmienia tylko wpisy, które nadal mają starą ścieżkę.
UPDATE "site_content"
SET "data" = replace("data"::text, '/images/20221223-115530_resize.jpg', '/images/dzial-mechaniczny-tlo.jpg')::jsonb,
    "updated_at" = NOW()
WHERE "data"::text LIKE '%/images/20221223-115530_resize.jpg%';
