-- Przycisk „Oferta sponsorska” na stronie Kontakt prowadzi do podglądu broszury na stronie
-- „Zostań partnerem” (sekcja #oferta-sponsorska) zamiast do pliku PDF. PDF zostaje pod
-- przyciskiem „Pobierz ofertę” na stronie partnerów (Ustawienia strony → sponsorPdf).
-- Idempotentna: zmienia tylko bloki kontaktu z pustym linkiem albo linkiem do PDF.

UPDATE "site_content" AS sc
SET "data" = jsonb_set(sc."data", '{blocks}', (
      SELECT jsonb_agg(
        CASE
          WHEN jsonb_typeof(b) = 'object' AND b->>'type' = 'contact'
           AND coalesce(b->>'sponsorHref', '') IN ('', '/docs/oferta-sponsorska-iron-warriors.pdf')
          THEN b || jsonb_build_object('sponsorHref', '/zostan-partnerem#oferta-sponsorska')
          ELSE b
        END
        ORDER BY ord)
      FROM jsonb_array_elements(sc."data"->'blocks') WITH ORDINALITY AS t(b, ord)
    )),
    "updated_at" = NOW()
WHERE jsonb_typeof(sc."data"->'blocks') = 'array'
  AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(sc."data"->'blocks') AS t(b)
    WHERE jsonb_typeof(b) = 'object' AND b->>'type' = 'contact'
      AND coalesce(b->>'sponsorHref', '') IN ('', '/docs/oferta-sponsorska-iron-warriors.pdf')
  );
