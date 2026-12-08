-- „Nasze rekordy” na stronie głównej: zostają tylko dwa rekordy (Prototype ICE i Prototype
-- Battery Electric), bez liczby członków zespołu i liczby bolidów. Dotyczy wyłącznie
-- strony głównej (area 'home'); statystyki na stronach bolidów zostają.
-- Idempotentna: usuwa tylko wiersze o tych etykietach, jeśli jeszcze są.

-- Pole „stats” treści strony głównej: wiersze [etykieta, wartość, jednostka].
UPDATE "site_content" AS sc
SET "data" = jsonb_set(sc."data", '{stats}', (
      SELECT coalesce(jsonb_agg(r ORDER BY ord), '[]'::jsonb)
      FROM jsonb_array_elements(sc."data"->'stats') WITH ORDINALITY AS t(r, ord)
      WHERE NOT (coalesce(r->>0, r->>'label', '') IN ('Członków zespołu', 'Bolidy'))
    )),
    "updated_at" = NOW()
WHERE sc."area" = 'home'
  AND jsonb_typeof(sc."data"->'stats') = 'array'
  AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(sc."data"->'stats') AS t(r)
    WHERE coalesce(r->>0, r->>'label', '') IN ('Członków zespołu', 'Bolidy')
  );

-- Bloki „stats” zapisane w panelu na stronie głównej: lista „items”.
UPDATE "site_content" AS sc
SET "data" = jsonb_set(sc."data", '{blocks}', (
      SELECT jsonb_agg(
        CASE
          WHEN jsonb_typeof(b) = 'object' AND b->>'type' = 'stats' AND jsonb_typeof(b->'items') = 'array'
          THEN jsonb_set(b, '{items}', (
            SELECT coalesce(jsonb_agg(i ORDER BY iord), '[]'::jsonb)
            FROM jsonb_array_elements(b->'items') WITH ORDINALITY AS u(i, iord)
            WHERE NOT (coalesce(i->>'label', i->>0, '') IN ('Członków zespołu', 'Bolidy'))
          ))
          ELSE b
        END
        ORDER BY ord)
      FROM jsonb_array_elements(sc."data"->'blocks') WITH ORDINALITY AS t(b, ord)
    )),
    "updated_at" = NOW()
WHERE sc."area" = 'home'
  AND jsonb_typeof(sc."data"->'blocks') = 'array'
  AND EXISTS (
    SELECT 1
    FROM jsonb_array_elements(sc."data"->'blocks') AS t(b),
         jsonb_array_elements(CASE WHEN jsonb_typeof(b->'items') = 'array' THEN b->'items' ELSE '[]'::jsonb END) AS u(i)
    WHERE jsonb_typeof(b) = 'object' AND b->>'type' = 'stats'
      AND coalesce(i->>'label', i->>0, '') IN ('Członków zespołu', 'Bolidy')
  );
