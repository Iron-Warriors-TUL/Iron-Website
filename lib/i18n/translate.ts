import 'server-only'
import { and, eq, inArray } from 'drizzle-orm'
import { db } from '@/lib/db'
import { navItems, posts, projects, translations, vehicles } from '@/lib/db/schema'
import { contentAreas } from '@/lib/content-registry'
import { listEntries, UNTRANSLATED_AREAS } from '@/lib/content'
import { TRANSLATED_LOCALES, type Locale } from '@/lib/i18n/config'
import { collectUnits } from '@/lib/i18n/strings'
import { UI_TEXTS } from '@/lib/i18n/ui'
import { sourceHash } from '@/lib/i18n/hash'
import { DEEPL_TERMS, isTemplated, translateConsistently } from '@/lib/i18n/consistency'
import { createHash } from 'node:crypto'

/*
 * Automatyczne tłumaczenie strony. Po każdym zapisie w panelu (lib/cms-cache.ts) zbieramy
 * wszystkie polskie teksty strony publicznej, wysyłamy do usługi tłumaczeń tylko te,
 * których jeszcze nie ma w tabeli `translations`, i zapisujemy wyniki. Strona czyta
 * tłumaczenia z bazy, więc odwiedziny niczego nie kosztują.
 *
 * Usługa: DeepL (DEEPL_API_KEY) albo Microsoft Translator (AZURE_TRANSLATOR_KEY
 * i AZURE_TRANSLATOR_REGION). Bez klucza tłumaczenia można wpisać ręcznie w panelu.
 */

type Provider = {
  name: string
  /** Do ilu tekstów naraz i ilu znaków w jednym zapytaniu. */
  batch: { items: number; chars: number }
  translate(texts: string[], locale: Locale): Promise<string[]>
}

const DEEPL_TARGET: Record<string, string> = { en: 'EN-GB', de: 'DE' }

const DEEPL_CONTEXT =
  'Website of Iron Warriors, a student racing team from Lodz University of Technology (Politechnika Łódzka, Poland) ' +
  'that builds ultra energy-efficient prototype vehicles (in Polish "bolidy"; translate as vehicles, not racing cars) (Eco Arrow 2, Eco Arrow 3) for Shell Eco-marathon and Educ Eco. ' +
  'Texts are page sections, buttons and labels: team, vehicles, departments, sponsors, partners, news. ' +
  'Keep names of people, vehicles, competitions and companies unchanged; "km/l" is fuel efficiency.'

/*
 * Glosariusz DeepL (lib/i18n/consistency.ts → DEEPL_TERMS): np. „bolid” zawsze jako
 * „vehicle”/„Fahrzeug”, a nie „racing car”/„Rennwagen”. Tworzymy go w usłudze raz na
 * treść słownika (nazwa z jej skrótem) i używamy ponownie; stare wersje usuwamy.
 * Gdy się nie uda, tłumaczymy bez glosariusza.
 */
const GLOSSARY_PREFIX = 'iron-warriors'
let glossaryId: Promise<string | null> | null = null

/** Jeden glosariusz wielojęzyczny (API v3: osobny słownik na każdą parę językową). */
async function deeplGlossary(base: string, apiKey: string): Promise<string | null> {
  const dictionaries = Object.entries(DEEPL_TERMS)
    .filter(([, terms]) => Object.keys(terms).length > 0)
    .map(([locale, terms]) => ({
      source_lang: 'pl',
      target_lang: locale,
      entries: Object.entries(terms)
        .map(([pl, target]) => `${pl}\t${target}`)
        .join('\n'),
      entries_format: 'tsv',
    }))
  if (dictionaries.length === 0) return null
  const hash = createHash('sha256').update(JSON.stringify(dictionaries)).digest('hex').slice(0, 10)
  const name = `${GLOSSARY_PREFIX}-${hash}`
  const headers = { Authorization: `DeepL-Auth-Key ${apiKey}`, 'Content-Type': 'application/json' }
  try {
    const list = await fetch(`${base}/v3/glossaries`, { headers, signal: AbortSignal.timeout(20_000) })
    if (!list.ok) throw new Error(`HTTP ${list.status}`)
    const { glossaries = [] } = (await list.json()) as { glossaries?: { glossary_id: string; name: string }[] }
    // Starsze wersje naszego słownika zajmują limit glosariuszy planu: usuwamy je.
    for (const old of glossaries) {
      if (old.name.startsWith(GLOSSARY_PREFIX) && old.name !== name) {
        await fetch(`${base}/v3/glossaries/${old.glossary_id}`, { method: 'DELETE', headers }).catch(() => {})
      }
    }
    const current = glossaries.find((g) => g.name === name)
    if (current) return current.glossary_id
    const created = await fetch(`${base}/v3/glossaries`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ name, dictionaries }),
      signal: AbortSignal.timeout(20_000),
    })
    if (!created.ok) throw new Error(`HTTP ${created.status}`)
    return ((await created.json()) as { glossary_id: string }).glossary_id
  } catch (error) {
    console.warn('[i18n] glosariusz DeepL niedostępny, tłumaczę bez niego:', error instanceof Error ? error.message : error)
    return null
  }
}

function deepl(apiKey: string): Provider {
  // Klucze darmowego planu kończą się na „:fx” i mają osobny adres API.
  const base = apiKey.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com'
  const glossary = () => (glossaryId ??= deeplGlossary(base, apiKey))
  return {
    name: 'deepl',
    batch: { items: 50, chars: 100_000 },
    async translate(texts, locale) {
      const glossaryId = await glossary()
      const request = (quality: boolean, glossary: boolean) =>
        fetch(`${base}/v2/translate`, {
          method: 'POST',
          headers: { Authorization: `DeepL-Auth-Key ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: texts,
            source_lang: 'PL',
            target_lang: DEEPL_TARGET[locale] ?? locale.toUpperCase(),
            preserve_formatting: true,
            // Kontekst nie jest tłumaczony ani liczony do limitu, a poprawia dobór słów.
            context: DEEPL_CONTEXT,
            // Niemiecki w formie grzecznościowej (Sie): stronę czytają sponsorzy i uczelnie.
            ...(locale === 'de' ? { formality: 'prefer_more' } : {}),
            // Najdokładniejszy model DeepL (next-gen); gdy niedostępny, zwykły.
            ...(quality ? { model_type: 'quality_optimized' } : {}),
            ...(glossary && glossaryId ? { glossary_id: glossaryId } : {}),
          }),
          signal: AbortSignal.timeout(60_000),
        })
      let response = await request(true, true)
      if (response.status === 400) response = await request(false, true)
      if (response.status === 400 && glossaryId) response = await request(false, false)
      if (!response.ok) throw new Error(`DeepL: HTTP ${response.status}`)
      const json = (await response.json()) as { translations?: { text: string }[] }
      const out = json.translations?.map((t) => t.text) ?? []
      if (out.length !== texts.length) throw new Error('DeepL: niepełna odpowiedź')
      return out
    },
  }
}

function azure(apiKey: string, region: string): Provider {
  return {
    name: 'azure',
    batch: { items: 100, chars: 40_000 },
    async translate(texts, locale) {
      const url = `https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&from=pl&to=${locale}`
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': apiKey,
          ...(region ? { 'Ocp-Apim-Subscription-Region': region } : {}),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(texts.map((text) => ({ Text: text }))),
        signal: AbortSignal.timeout(60_000),
      })
      if (!response.ok) throw new Error(`Microsoft Translator: HTTP ${response.status}`)
      const json = (await response.json()) as { translations: { text: string }[] }[]
      const out = json.map((item) => item.translations?.[0]?.text ?? '')
      if (out.length !== texts.length || out.some((text) => !text)) {
        throw new Error('Microsoft Translator: niepełna odpowiedź')
      }
      return out
    },
  }
}

export function getProvider(env: Record<string, string | undefined> = process.env): Provider | null {
  const deeplKey = env.DEEPL_API_KEY?.trim()
  if (deeplKey) return deepl(deeplKey)
  const azureKey = env.AZURE_TRANSLATOR_KEY?.trim()
  if (azureKey) return azure(azureKey, env.AZURE_TRANSLATOR_REGION?.trim() ?? '')
  return null
}

/** Wszystkie polskie teksty strony publicznej (treści z CMS i stałe napisy). */
export async function collectSources(): Promise<string[]> {
  const units = new Set<string>(UI_TEXTS)
  for (const area of contentAreas) {
    if (UNTRANSLATED_AREAS.has(area.key)) continue
    for (const entry of await listEntries(area.key)) collectUnits(entry.data, units)
  }
  const [nav, vehicleRows, projectRows, postRows] = await Promise.all([
    db.select({ label: navItems.label }).from(navItems),
    db.select().from(vehicles),
    db.select().from(projects),
    db.select().from(posts).where(eq(posts.published, true)),
  ])
  collectUnits(nav, units)
  collectUnits(vehicleRows, units)
  collectUnits(projectRows, units)
  collectUnits(postRows, units)
  return [...units]
}

/** Limit znaków na jedno uruchomienie: chroni miesięczny limit darmowego planu usługi. */
const MAX_CHARS_PER_RUN = 150_000

export type SyncResult = {
  provider: string | null
  sources: number
  translated: Partial<Record<Locale, number>>
  missing: Partial<Record<Locale, number>>
  error?: string
}

function batches(texts: string[], limit: Provider['batch']): string[][] {
  const out: string[][] = []
  let current: string[] = []
  let chars = 0
  for (const text of texts) {
    if (current.length > 0 && (current.length >= limit.items || chars + text.length > limit.chars)) {
      out.push(current)
      current = []
      chars = 0
    }
    current.push(text)
    chars += text.length
  }
  if (current.length > 0) out.push(current)
  return out
}

async function existingHashes(locale: Locale, hashes: string[]): Promise<Set<string>> {
  const found = new Set<string>()
  for (let i = 0; i < hashes.length; i += 1000) {
    const rows = await db
      .select({ hash: translations.sourceHash })
      .from(translations)
      .where(and(eq(translations.locale, locale), inArray(translations.sourceHash, hashes.slice(i, i + 1000))))
    for (const row of rows) found.add(row.hash)
  }
  return found
}

/** Zapisane tłumaczenia krótkich tekstów z liczbami (wzorce szablonów); ręczne pierwsze. */
export async function knownTemplated(locale: Locale): Promise<{ source: string; text: string }[]> {
  const rows = await db
    .select({ source: translations.source, text: translations.text, manual: translations.manual })
    .from(translations)
    .where(eq(translations.locale, locale))
  return rows
    .filter((row) => isTemplated(row.source))
    .sort((a, b) => Number(b.manual) - Number(a.manual))
    .map(({ source, text }) => ({ source, text }))
}

/** Tłumaczy brakujące teksty na wszystkie języki. Bez klucza usługi tylko liczy braki. */
export async function syncTranslations(): Promise<SyncResult> {
  const provider = getProvider()
  const sources = await collectSources()
  const byHash = new Map(sources.map((text) => [sourceHash(text), text]))
  const hashes = [...byHash.keys()]
  const result: SyncResult = { provider: provider?.name ?? null, sources: sources.length, translated: {}, missing: {} }
  let budget = MAX_CHARS_PER_RUN

  for (const locale of TRANSLATED_LOCALES) {
    const existing = await existingHashes(locale, hashes)
    const missing = hashes.filter((hash) => !existing.has(hash))
    result.missing[locale] = missing.length
    result.translated[locale] = 0
    if (!provider || missing.length === 0) continue

    const texts = missing.map((hash) => byHash.get(hash) as string)
    // Wzorce dla tekstów różniących się liczbami (consistency.ts): najpierw ręczne.
    const known = await knownTemplated(locale)
    for (const batch of batches(texts, provider.batch)) {
      const size = batch.reduce((sum, text) => sum + text.length, 0)
      if (size > budget) break
      try {
        const out = await translateConsistently(batch, locale, (list) => provider.translate(list, locale), known)
        batch.forEach((source, index) => {
          if (isTemplated(source)) known.push({ source, text: out[index] })
        })
        budget -= size
        await db
          .insert(translations)
          .values(
            batch.map((source, index) => ({
              locale,
              sourceHash: sourceHash(source),
              source,
              text: out[index],
              provider: provider.name,
            })),
          )
          .onConflictDoNothing()
        result.translated[locale] = (result.translated[locale] ?? 0) + batch.length
        result.missing[locale] = (result.missing[locale] ?? 0) - batch.length
      } catch (error) {
        result.error = error instanceof Error ? error.message : String(error)
        return result
      }
    }
  }
  return result
}

let running: Promise<SyncResult> | null = null
let again = false

/**
 * Jedno tłumaczenie naraz: zapisy w trakcie trwającego tłumaczenia uruchomią jeszcze
 * jedno, po jego zakończeniu, zamiast wysyłać te same teksty kilka razy.
 */
export function runTranslationSync(): Promise<SyncResult> {
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    let result: SyncResult
    do {
      again = false
      result = await syncTranslations()
    } while (again && !result.error)
    return result
  })().finally(() => {
    running = null
  })
  return running
}
