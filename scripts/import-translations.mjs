// Wczytuje tłumaczenia z repozytorium (db/translations.json) do bazy. Uruchamiane przy
// każdym starcie kontenera, po migracjach. Dzięki temu nowa baza (lokalna, testowa,
// produkcyjna) od razu ma tłumaczenia przygotowane wcześniej, a DeepL/Azure tłumaczy
// przy starcie tylko teksty, których nie ma ani w bazie, ani w pliku.
//
// Zasady (nic, co poprawiono w panelu danej bazy, nie zostanie nadpisane):
// - brakujące w bazie tłumaczenie z pliku → dodajemy,
// - w bazie jest tłumaczenie automatyczne, a w pliku ręczne (manual) → bierzemy z pliku,
// - w każdym innym przypadku zostaje to, co jest w bazie.
//
// Plik odświeża scripts/export-translations.mjs (zob. MAINTENANCE.md, „Tłumaczenia”).
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import pg from 'pg'

for (const envFile of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(envFile)
  } catch {
    // plik opcjonalny
  }
}

const FILE = process.argv[2] || 'db/translations.json'

if (!existsSync(FILE)) {
  console.log(`[i18n] Brak ${FILE}: pomijam import tłumaczeń z repozytorium.`)
  process.exit(0)
}
if (!process.env.DATABASE_URL) {
  console.error('Ustaw DATABASE_URL (zobacz .env.example).')
  process.exit(1)
}

/** @type {Record<string, { source: string; text: string; manual?: boolean }[]>} */
const data = JSON.parse(readFileSync(FILE, 'utf8').replace(/^\uFEFF/, ''))
const rows = []
for (const [locale, entries] of Object.entries(data)) {
  for (const entry of entries) {
    if (typeof entry?.source !== 'string' || typeof entry?.text !== 'string' || !entry.text.trim()) continue
    // Ten sam klucz co lib/i18n/hash.ts.
    const hash = createHash('sha256').update(entry.source).digest('hex')
    rows.push([locale, hash, entry.source, entry.text, entry.manual === true])
  }
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
let added = 0
let updated = 0
try {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // Paczki po 500 wierszy (5 parametrów na wiersz, limit PostgreSQL to 65535).
    for (let i = 0; i < rows.length; i += 500) {
      const batch = rows.slice(i, i + 500)
      const values = batch
        .map((_, j) => `($${j * 5 + 1}, $${j * 5 + 2}, $${j * 5 + 3}, $${j * 5 + 4}, $${j * 5 + 5}, 'repo')`)
        .join(', ')
      const { rows: result } = await client.query(
        `INSERT INTO "translations" ("locale", "source_hash", "source", "text", "manual", "provider")
         VALUES ${values}
         ON CONFLICT ("locale", "source_hash") DO UPDATE
           SET "text" = EXCLUDED."text", "manual" = TRUE, "provider" = 'repo', "updated_at" = NOW()
           WHERE "translations"."manual" = FALSE AND EXCLUDED."manual" = TRUE
         RETURNING (xmax = 0) AS inserted`,
        batch.flat(),
      )
      for (const row of result) row.inserted ? added++ : updated++
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
} finally {
  await pool.end()
}

console.log(
  `[i18n] Tłumaczenia z repozytorium: w pliku ${rows.length}, dodano ${added}, zastąpiono automatycznych ręcznymi ${updated}.`,
)
