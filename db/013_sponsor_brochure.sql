-- Oferta sponsorska: PDF przeniesiony z WordPressa (który zniknie po zmianie strony) do
-- public/docs, a strona „Zostań partnerem” dostaje podgląd broszury (strony jako obrazy).
-- Idempotentna: zmienia tylko wpisy, które nadal mają stare wartości.

-- Wszystkie odnośniki do starego pliku (Ustawienia strony, bloki kontaktu itd.).
UPDATE "site_content"
SET "data" = replace("data"::text,
      'https://ironwarriors.p.lodz.pl/wp-content/uploads/2026/05/Broszura-sponsorska-bez-spadow.pdf',
      '/docs/oferta-sponsorska-iron-warriors.pdf')::jsonb,
    "updated_at" = NOW()
WHERE "data"::text LIKE '%wp-content/uploads/2026/05/Broszura-sponsorska-bez-spadow.pdf%';

-- Zapisane w panelu bloki „Oferta dla partnerów” bez pól broszury dostają domyślne strony.
UPDATE "site_content" AS sc
SET "data" = jsonb_set(sc."data", '{blocks}', (
      SELECT jsonb_agg(
        CASE
          WHEN b->>'type' = 'partnerOffer' AND NOT (b ? 'brochurePages') THEN b || jsonb_build_object(
            'brochureTitle', 'Oferta sponsorska',
            'brochurePages', jsonb_build_array(
              '/images/oferta/oferta-sponsorska-01-okladka.jpg',
              '/images/oferta/oferta-sponsorska-02-o-nas.jpg',
              '/images/oferta/oferta-sponsorska-03-partner.jpg',
              '/images/oferta/oferta-sponsorska-04-partner-wspierajacy.jpg',
              '/images/oferta/oferta-sponsorska-05-partner-strategiczny-glowny.jpg',
              '/images/oferta/oferta-sponsorska-06-kontakt.jpg'))
          ELSE b
        END
        ORDER BY ord)
      FROM jsonb_array_elements(sc."data"->'blocks') WITH ORDINALITY AS t(b, ord)
    )),
    "updated_at" = NOW()
WHERE jsonb_typeof(sc."data"->'blocks') = 'array'
  AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(sc."data"->'blocks') AS t(b)
    WHERE jsonb_typeof(b) = 'object' AND b->>'type' = 'partnerOffer' AND NOT (b ? 'brochurePages')
  );
