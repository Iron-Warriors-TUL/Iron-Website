import { timingSafeEqual } from 'node:crypto'
import { after } from 'next/server'
import { revalidateTag } from 'next/cache'
import { CMS_TAG } from '@/lib/cms-cache'
import { getProvider, runTranslationSync } from '@/lib/i18n/translate'
import { INTERNAL_TOKEN_ENV } from '@/lib/i18n/startup'

/*
 * Wywoływane raz przy starcie serwera (lib/i18n/startup.ts): tłumaczy wszystkie
 * teksty strony, które nie mają jeszcze tłumaczenia. Istniejących nie nadpisuje,
 * więc poprawki z panelu (Tłumaczenia) zostają. Dostęp tylko z kluczem procesu.
 */

function authorized(request: Request): boolean {
  const expected = process.env[INTERNAL_TOKEN_ENV]
  const given = request.headers.get('x-iw-internal')
  if (!expected || !given || given.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected))
}

function sum(values: Partial<Record<string, number>>): number {
  return Object.values(values).reduce<number>((total, n) => total + (n ?? 0), 0)
}

async function translateEverythingMissing() {
  const hasProvider = getProvider() !== null
  let total = 0
  try {
    // Jedno uruchomienie ma limit znaków; powtarzamy, dopóki coś ubywa.
    for (let round = 1; round <= 20; round++) {
      const result = await runTranslationSync()
      const translated = sum(result.translated)
      const missing = sum(result.missing)
      total += translated
      if (result.error) {
        console.error(`[i18n] start: tłumaczenie przerwane (${result.error}); brakuje ${missing}`)
        break
      }
      if (!hasProvider) {
        if (missing > 0) {
          console.warn(
            `[i18n] start: ${missing} tłumaczeń brakuje, a nie ma DEEPL_API_KEY ani AZURE_TRANSLATOR_KEY — /en i /de pokażą polski tekst`,
          )
        }
        break
      }
      if (missing === 0) {
        console.log(`[i18n] start: wszystkie teksty (${result.sources}) mają tłumaczenia; nowych: ${total}`)
        break
      }
      if (translated === 0) {
        console.warn(`[i18n] start: nadal brakuje ${missing} tłumaczeń`, result.missing)
        break
      }
    }
  } catch (error) {
    console.error('[i18n] start: nie udało się sprawdzić tłumaczeń', error)
  }
  // Od razu, bez serwowania starej (polskiej) wersji: start zdarza się rzadko.
  if (total > 0) revalidateTag(CMS_TAG, { expire: 0 })
}

export async function POST(request: Request) {
  if (!authorized(request)) return new Response(null, { status: 404 })
  // Odpowiadamy od razu; tłumaczenie (nawet kilka minut) idzie po odpowiedzi.
  after(translateEverythingMissing)
  return Response.json({ started: true }, { status: 202 })
}
