-- Logotypy projektów bez białego tła (strona ma półprzezroczyste tło ze zdjęciem, więc
-- białe prostokąty były widoczne) i logo „Studenckie Koła Naukowe Tworzą Innowacje”
-- z ciemnym napisem (biały napis był niewidoczny na jasnym tle). Nowe nazwy plików,
-- żeby zoptymalizowane obrazy z cache (/_next/image, 30 dni) nie pokazywały starych wersji.
-- Migracja jest idempotentna: podmienia tylko stare ścieżki, jeśli jeszcze występują.
UPDATE "projects" SET
  "image_urls" = replace(replace(replace(replace(replace(replace("image_urls",
    '/images/mein_studenckie_kola_naukowe_tworza_innowacje_logo-q8wspiz5tcz78wkgv3ynloo8s0w6w4f5bzl625utxc.png', '/images/skn-tworza-innowacje-ciemne.png'),
    '/images/SSPL-stare-logo-rr4nmp5pr58d0u3xzlanyme86r9menhiyx7rul4em8.png', '/images/samorzad-pl-logo-przezroczyste.png'),
    '/images/Lodz-Akademicka-2025-kolor-rr48qubzm9oobmgy0gqb0cd8ryfnah6aaohrotn3sw.png', '/images/lodz-akademicka-2025-przezroczyste.png'),
    '/images/2024.png', '/images/lodz-akademicka-2024-przezroczyste.png'),
    '/images/2023-rr4a6fp2qwb9l3j0qrl3vbo2lc4xsdzw21l7zl569s.png', '/images/lodz-akademicka-2023-przezroczyste.png'),
    '/images/2022-rr4a50xshuds65kqz5n94oh6ij348qedv2d02n8fls.png', '/images/lodz-akademicka-2022-przezroczyste.png'),
  "blocks" = replace(replace(replace(replace(replace(replace("blocks"::text,
    '/images/mein_studenckie_kola_naukowe_tworza_innowacje_logo-q8wspiz5tcz78wkgv3ynloo8s0w6w4f5bzl625utxc.png', '/images/skn-tworza-innowacje-ciemne.png'),
    '/images/SSPL-stare-logo-rr4nmp5pr58d0u3xzlanyme86r9menhiyx7rul4em8.png', '/images/samorzad-pl-logo-przezroczyste.png'),
    '/images/Lodz-Akademicka-2025-kolor-rr48qubzm9oobmgy0gqb0cd8ryfnah6aaohrotn3sw.png', '/images/lodz-akademicka-2025-przezroczyste.png'),
    '/images/2024.png', '/images/lodz-akademicka-2024-przezroczyste.png'),
    '/images/2023-rr4a6fp2qwb9l3j0qrl3vbo2lc4xsdzw21l7zl569s.png', '/images/lodz-akademicka-2023-przezroczyste.png'),
    '/images/2022-rr4a50xshuds65kqz5n94oh6ij348qedv2d02n8fls.png', '/images/lodz-akademicka-2022-przezroczyste.png')::jsonb
WHERE "image_urls" ~ '(mein_studenckie_kola|SSPL-stare-logo|Lodz-Akademicka-2025-kolor|/images/2024\.png|/images/202[23]-rr4a)'
   OR "blocks"::text ~ '(mein_studenckie_kola|SSPL-stare-logo|Lodz-Akademicka-2025-kolor|/images/2024\.png|/images/202[23]-rr4a)';
