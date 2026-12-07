-- Strona partnerów: tło eco-arrow-2-electric-5.jpg istnieje tylko w 1024 px, a było
-- rozciągane na całą długą stronę. Podmiana na zdjęcie z tej samej sesji w 2560 px oraz
-- usunięcie nieużywanego już „tła dolnego paska” (pusty pasek nad stopką).
-- Idempotentna: zmienia tylko wpisy, które nadal mają stare wartości.
UPDATE "site_content"
SET "data" = replace("data"::text, '/images/eco-arrow-2-electric-5.jpg', '/images/eco-arrow-2-electric-1.jpg')::jsonb,
    "updated_at" = NOW()
WHERE "area" = 'partner-years' AND "data"::text LIKE '%/images/eco-arrow-2-electric-5.jpg%';

UPDATE "site_content"
SET "data" = "data" - 'bottomBackground', "updated_at" = NOW()
WHERE "area" = 'partner-years' AND "data" ? 'bottomBackground';

-- Katalog partnerów: logo Fundacji PŁ w wersji poziomej (w kwadratowym pliku napis był
-- bardzo mały) i logo ministerstwa w większej rozdzielczości.
UPDATE "site_content"
SET "data" = replace(replace("data"::text,
      '/images/fundacjapl.png', '/images/logo-fundacja-politechniki-lodzkiej-1000px-768x191.png'),
      '/images/01_znak_siatka_podstawowy_kolor_biale_tlo-768x239.png', '/images/01_znak_siatka_podstawowy_kolor_biale_tlo-1024x319.png')::jsonb,
    "updated_at" = NOW()
WHERE "area" = 'partner-catalog'
  AND ("data"::text LIKE '%/images/fundacjapl.png%' OR "data"::text LIKE '%01_znak_siatka_podstawowy_kolor_biale_tlo-768x239.png%');
