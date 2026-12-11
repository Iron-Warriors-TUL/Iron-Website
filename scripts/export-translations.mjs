// Zapisuje wszystkie tłumaczenia z bazy do pliku db/translations.json, który trafia do
// repozytorium. Przy starcie każdej instancji scripts/import-translations.mjs wczytuje go
// do bazy, więc raz przetłumaczony tekst nie jest już wysyłany do DeepL/Azure.
//
// Użycie (zob. MAINTENANCE.md, „Tłumaczenia”):
//   pnpm translations:export                       # z komputera, baza z .env / .env.local
//   docker compose exec -T app node scripts/export-translations.mjs - > db/translations.json   # serwer (sh/bash)
//
// Plik jest posortowany, żeby różnice w gicie pokazywały tylko zmienione teksty.
// Tłumaczenia, które są w pliku, a których nie ma w tej bazie, zostają w pliku.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import pg from 'pg'

for (const envFile of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(envFile)
  } catch {
    // plik opcjonalny
  }
}

// `-` = wypisz na standardowe wyjście (eksport z kontenera, którego system plików jest tylko do odczytu).
const OUT = process.argv[2] || 'db/translations.json'
const TO_STDOUT = OUT === '-'
// Poprzednia zawartość pliku; przy eksporcie z kontenera czytamy plik z obrazu.
const BASE = !TO_STDOUT && existsSync(OUT) ? OUT : 'db/translations.json'

if (!process.env.DATABASE_URL) {
  console.error('Ustaw DATABASE_URL (zobacz .env.example).')
  process.exit(1)
}

/** @type {Record<string, Map<string, { text: string; manual: boolean }>>} */
const byLocale = {}
const put = (locale, source, text, manual) => {
  byLocale[locale] ??= new Map()
  byLocale[locale].set(source, { text, manual })
}

if (existsSync(BASE)) {
  const previous = JSON.parse(readFileSync(BASE, 'utf8').replace(/^\uFEFF/, ''))
  for (const [locale, entries] of Object.entries(previous)) {
    for (const entry of entries) put(locale, entry.source, entry.text, entry.manual === true)
  }
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
let fromDb = 0
try {
  const { rows } = await pool.query(
    `SELECT "locale", "source", "text", "manual" FROM "translations" WHERE "text" <> ''`,
  )
  for (const row of rows) {
    const known = byLocale[row.locale]?.get(row.source)
    // Ręcznej poprawki z pliku nie zastępujemy automatem z bazy.
    if (known?.manual && !row.manual) continue
    put(row.locale, row.source, row.text, row.manual)
    fromDb++
  }
} finally {
  await pool.end()
}

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0)
const out = {}
for (const locale of Object.keys(byLocale).sort(compare)) {
  out[locale] = [...byLocale[locale]]
    .sort(([a], [b]) => compare(a, b))
    .map(([source, { text, manual }]) => (manual ? { source, text, manual: true } : { source, text }))
}

const json = `${JSON.stringify(out, null, 2)}\n`
if (TO_STDOUT) process.stdout.write(json)
else writeFileSync(OUT, json, 'utf8')
const counts = Object.entries(out)
  .map(([locale, entries]) => `${locale}: ${entries.length}`)
  .join(', ')
// Komunikat na stderr, żeby przy `-` nie trafił do pliku.
console.error(`[i18n] Zapisano ${TO_STDOUT ? 'na wyjście' : OUT} (${counts}); z bazy ${fromDb}.`)
