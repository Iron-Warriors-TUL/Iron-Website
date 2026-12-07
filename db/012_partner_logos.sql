-- Katalog partnerów (panel: „Katalog partnerów”, wiersze [id, nazwa, logo, link]):
-- - logotypy w lepszej jakości: Młodzi w Łodzi (z wektora), OiZ PŁ (480 px zamiast 200 px),
-- - poprawne logotypy zamiast cudzych: igus (było logo PŁ), Strefa Drukarek (było logo
--   Arpaprint), Tor Łódź (było logo TBP),
-- - bez linku dla Nordyński Rent Car: domena nordynski-rent.pl prowadzi teraz do strony
--   z kasynami online.
-- Idempotentna: zmienia tylko wiersze, które nadal mają stare wartości.
UPDATE "site_content" AS sc
SET "data" = jsonb_set(sc."data", '{items}', (
      SELECT jsonb_agg(
        CASE
          WHEN r->>2 = '/images/logo-mlodzi-w-lodzi.png' THEN jsonb_set(r, '{2}', '"/images/partner-mlodzi-w-lodzi.png"')
          WHEN r->>2 = '/images/partner-oiz.webp' THEN jsonb_set(r, '{2}', '"/images/partner-oiz-pl.png"')
          WHEN r->>1 = 'igus' AND r->>2 = '/images/partner-pl.png' THEN jsonb_set(r, '{2}', '"/images/partner-igus.png"')
          WHEN r->>1 = 'Strefa Drukarek' AND r->>2 = '/images/partner-arpaprint.png' THEN jsonb_set(r, '{2}', '"/images/partner-strefa-drukarek.png"')
          WHEN r->>1 = 'Tor Łódź' AND r->>2 = '/images/partner-tbp.png' THEN jsonb_set(r, '{2}', '"/images/partner-tor-lodz.png"')
          WHEN r->>3 LIKE '%nordynski-rent.pl%' THEN jsonb_set(r, '{3}', '""')
          ELSE r
        END
        ORDER BY ord)
      FROM jsonb_array_elements(sc."data"->'items') WITH ORDINALITY AS t(r, ord)
    )),
    "updated_at" = NOW()
WHERE sc."area" = 'partner-catalog'
  AND jsonb_typeof(sc."data"->'items') = 'array'
  AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(sc."data"->'items') AS t(r)
    WHERE jsonb_typeof(r) = 'array' AND (
      r->>2 IN ('/images/logo-mlodzi-w-lodzi.png', '/images/partner-oiz.webp')
      OR (r->>1 = 'igus' AND r->>2 = '/images/partner-pl.png')
      OR (r->>1 = 'Strefa Drukarek' AND r->>2 = '/images/partner-arpaprint.png')
      OR (r->>1 = 'Tor Łódź' AND r->>2 = '/images/partner-tbp.png')
      OR r->>3 LIKE '%nordynski-rent.pl%'
    )
  );
