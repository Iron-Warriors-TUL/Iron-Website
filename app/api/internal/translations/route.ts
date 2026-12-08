import { timingSafeEqual } from 'node:crypto'
import { revalidateTag } from 'next/cache'
import { CMS_TAG } from '@/lib/cms-cache'
import { getProvider, runTranslationSync } from '@/lib/i18n/translate'
import { INTERNAL_TOKEN_ENV } from '@/lib/i18n/startup'

/*
 * Wywoływane przy starcie serwera (lib/i18n/startup.ts): jedna runda tłumaczenia tekstów
 * strony, które nie mają jeszcze żadnego tłumaczenia. Istniejących (automatycznych
 * i poprawionych w panelu) nie wysyła ponownie do usługi i nie nadpisuje.
 * Start woła ten adres w pętli, dopóki coś ubywa. Dostęp tylko z kluczem procesu.
 */

export const maxDuration = 300

function authorized(request: Request): boolean {
  const expected = process.env[INTERNAL_TOKEN_ENV]
  const given = request.headers.get('x-iw-internal')
  if (!expected || !given || given.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected))
}

function sum(values: Partial<Record<string, number>>): number {
  return Object.values(values).reduce<number>((total, n) => total + (n ?? 0), 0)
}

export async function POST(request: Request) {
  if (!authorized(request)) return new Response(null, { status: 404 })
  const result = await runTranslationSync()
  const translated = sum(result.translated)
  // Od razu, bez serwowania starej (polskiej) wersji: zdarza się tylko przy starcie.
  if (translated > 0) revalidateTag(CMS_TAG, { expire: 0 })
  return Response.json({
    provider: getProvider()?.name ?? null,
    sources: result.sources,
    translated,
    missing: sum(result.missing),
    error: result.error ?? null,
  })
}
