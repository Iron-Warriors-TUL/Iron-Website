'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { and, eq } from 'drizzle-orm'
import { db, pool } from '@/lib/db'
import { translations } from '@/lib/db/schema'
import { ADMIN_PATH, requireCms } from '@/lib/admin'
import { writeAuditLog } from '@/lib/audit'
import { invalidateCmsCache } from '@/lib/cms-cache'
import { isLocale, DEFAULT_LOCALE, TRANSLATED_LOCALES } from '@/lib/i18n/config'
import { sourceHash } from '@/lib/i18n/server'
import { getProvider, runTranslationSync } from '@/lib/i18n/translate'

const PAGE_PATH = `${ADMIN_PATH}/tlumaczenia`
const MAX_TEXT = 20_000

function readLocale(fd: FormData) {
  const locale = String(fd.get('locale') ?? '')
  if (!isLocale(locale) || locale === DEFAULT_LOCALE) throw new Error('Nieznany język.')
  return locale
}

/** Powrót na listę z zachowaniem filtrów (tylko parametry tej strony). */
function back(fd: FormData, extra: Record<string, string> = {}): never {
  const params = new URLSearchParams()
  for (const key of ['lang', 'q', 'status', 'page']) {
    const value = String(fd.get(`return_${key}`) ?? '')
    if (value) params.set(key, value)
  }
  for (const [key, value] of Object.entries(extra)) params.set(key, value)
  const query = params.toString()
  redirect(query ? `${PAGE_PATH}?${query}` : PAGE_PATH)
}

/** Ręczna poprawka tłumaczenia. Automat już jej nie nadpisze. */
export async function saveTranslation(fd: FormData) {
  const session = await requireCms()
  const locale = readLocale(fd)
  const source = String(fd.get('source') ?? '')
  const text = String(fd.get('text') ?? '').trim()
  if (!source || source.length > MAX_TEXT || text.length > MAX_TEXT) throw new Error('Nieprawidłowy tekst.')
  const hash = sourceHash(source)

  if (text) {
    await db
      .insert(translations)
      .values({ locale, sourceHash: hash, source, text, manual: true, provider: 'manual' })
      .onConflictDoUpdate({
        target: [translations.locale, translations.sourceHash],
        set: { text, manual: true, provider: 'manual', updatedAt: new Date() },
      })
  } else {
    await db.delete(translations).where(and(eq(translations.locale, locale), eq(translations.sourceHash, hash)))
  }
  await writeAuditLog(pool, {
    actorId: session.user.id,
    action: 'translation.save',
    targetType: 'translation',
    targetId: `${locale}/${hash.slice(0, 12)}`,
    details: { locale, source: source.slice(0, 120), cleared: !text },
  })
  invalidateCmsCache()
  revalidatePath('/', 'layout')
  back(fd, { saved: '1' })
}

/** Usuwa tłumaczenie (także ręczne): strona pokaże tekst polski, a tekst wróci do „Nowe teksty”. */
export async function resetTranslation(fd: FormData) {
  const session = await requireCms()
  const locale = readLocale(fd)
  const source = String(fd.get('source') ?? '')
  const hash = sourceHash(source)
  await db.delete(translations).where(and(eq(translations.locale, locale), eq(translations.sourceHash, hash)))
  await writeAuditLog(pool, {
    actorId: session.user.id,
    action: 'translation.reset',
    targetType: 'translation',
    targetId: `${locale}/${hash.slice(0, 12)}`,
    details: { locale, source: source.slice(0, 120) },
  })
  invalidateCmsCache()
  revalidatePath('/', 'layout')
  back(fd)
}

/** Przycisk „Przetłumacz brakujące teraz”: tłumaczy od razu i pokazuje wynik. */
export async function translateMissing(fd: FormData) {
  const session = await requireCms()
  if (!getProvider()) back(fd, { sync: 'nokey' })
  const result = await runTranslationSync()
  const translated = Object.values(result.translated).reduce((sum, n) => sum + (n ?? 0), 0)
  await writeAuditLog(pool, {
    actorId: session.user.id,
    action: 'translation.sync',
    targetType: 'translation',
    targetId: result.provider ?? 'none',
    details: { translated, error: result.error ?? null },
  })
  invalidateCmsCache()
  revalidatePath('/', 'layout')
  back(fd, result.error ? { sync: 'error' } : { sync: 'ok', done: String(translated) })
}

const REVIEW_PATH = `${PAGE_PATH}/nowe`

/**
 * Przegląd nowych tekstów: zapisuje zatwierdzone (i ewentualnie poprawione) propozycje
 * jako tłumaczenia ręczne, więc nic ich później nie nadpisze. Pole `only` = zapis jednego
 * tekstu; bez niego wszystkie niepominięte. Pominięte zostają bez tłumaczenia.
 */
export async function saveReviewed(fd: FormData) {
  const session = await requireCms()
  const count = Math.min(200, Number(fd.get('count')) || 0)
  const onlyRaw = fd.get('only')
  const only = onlyRaw === null || onlyRaw === '' ? null : Number(onlyRaw)

  let saved = 0
  for (let i = 0; i < count; i++) {
    if (only !== null && i !== only) continue
    if (only === null && fd.get(`skip_${i}`)) continue
    const source = String(fd.get(`src_${i}`) ?? '')
    if (!source || source.length > MAX_TEXT) continue
    const hash = sourceHash(source)
    for (const locale of TRANSLATED_LOCALES) {
      const value = fd.get(`${locale}_${i}`)
      if (value === null) continue
      const text = String(value).trim()
      if (!text || text.length > MAX_TEXT) continue
      await db
        .insert(translations)
        .values({ locale, sourceHash: hash, source, text, manual: true, provider: 'manual' })
        .onConflictDoUpdate({
          target: [translations.locale, translations.sourceHash],
          set: { text, manual: true, provider: 'manual', updatedAt: new Date() },
        })
      saved++
    }
  }
  await writeAuditLog(pool, {
    actorId: session.user.id,
    action: 'translation.review',
    targetType: 'translation',
    targetId: only === null ? 'all' : `item-${only}`,
    details: { saved },
  })
  invalidateCmsCache()
  revalidatePath('/', 'layout')
  redirect(`${REVIEW_PATH}?saved=${saved}`)
}
