import Link from 'next/link'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { translations } from '@/lib/db/schema'
import { ADMIN_PATH, requireCmsPage } from '@/lib/admin'
import { LOCALE_LABELS, TRANSLATED_LOCALES, isLocale, type Locale } from '@/lib/i18n/config'
import { sourceHash } from '@/lib/i18n/server'
import { collectSources, getProvider } from '@/lib/i18n/translate'
import { resetTranslation, saveTranslation, translateMissing } from '@/app/admin/translation-actions'
import { cn } from '@/lib/utils'

export const metadata = { title: 'Tłumaczenia' }

const PAGE_SIZE = 30
const STATUSES = { all: 'Wszystkie', missing: 'Bez tłumaczenia', auto: 'Automatyczne', manual: 'Poprawione ręcznie' } as const
type Status = keyof typeof STATUSES

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? ''

export default async function TranslationsPage({ searchParams }: Props) {
  await requireCmsPage()
  const params = await searchParams
  const langParam = one(params.lang)
  const locale: Exclude<Locale, 'pl'> =
    isLocale(langParam) && langParam !== 'pl' ? (langParam as Exclude<Locale, 'pl'>) : TRANSLATED_LOCALES[0]
  const q = one(params.q).trim().toLowerCase()
  const statusParam = one(params.status)
  const status: Status = statusParam in STATUSES ? (statusParam as Status) : 'all'
  const page = Math.max(1, Number(one(params.page)) || 1)

  const [sources, rows] = await Promise.all([
    collectSources(),
    db
      .select({ hash: translations.sourceHash, text: translations.text, manual: translations.manual })
      .from(translations)
      .where(eq(translations.locale, locale)),
  ])
  const byHash = new Map(rows.map((row) => [row.hash, row]))
  const items = sources.map((source) => {
    const row = byHash.get(sourceHash(source))
    return { source, text: row?.text ?? '', state: row ? (row.manual ? 'manual' : 'auto') : 'missing' } as const
  })
  const missingCount = items.filter((item) => item.state === 'missing').length

  const filtered = items.filter(
    (item) =>
      (status === 'all' || item.state === status) &&
      (!q || item.source.toLowerCase().includes(q) || item.text.toLowerCase().includes(q)),
  )
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const provider = getProvider()
  const hrefWith = (changes: Record<string, string>) => {
    const next = new URLSearchParams({ lang: locale, ...(q ? { q } : {}), status, page: String(current), ...changes })
    return `${ADMIN_PATH}/tlumaczenia?${next.toString()}`
  }
  const returnFields = (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="return_lang" value={locale} />
      <input type="hidden" name="return_q" value={q} />
      <input type="hidden" name="return_status" value={status} />
      <input type="hidden" name="return_page" value={String(current)} />
    </>
  )

  const sync = one(params.sync)
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Tłumaczenia</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Treści piszesz po polsku. Całą stronę przetłumaczyliśmy raz
          {provider ? ` (${provider.name === 'deepl' ? 'DeepL' : 'Microsoft Translator'})` : ''} i zapisaliśmy w bazie;
          kolejne starty serwera tłumaczą tylko teksty, które nie mają żadnego tłumaczenia. Nowe teksty z panelu nie są
          tłumaczone same: w „Nowe teksty” dostajesz propozycje do zatwierdzenia lub poprawienia. Tutaj możesz poprawić
          każde tłumaczenie: poprawionego nic nie nadpisze. Puste pole lub „Usuń tłumaczenie” przywraca tekst polski.
        </p>
      </div>

      {!provider && (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
          Automatyczne tłumaczenie jest wyłączone: brak klucza <code>DEEPL_API_KEY</code> (albo{' '}
          <code>AZURE_TRANSLATOR_KEY</code>) w ustawieniach serwera. Tłumaczenia można wpisywać ręcznie.
        </p>
      )}
      {sync === 'ok' && (
        <p className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm">
          Przetłumaczono tekstów: {one(params.done) || '0'}.
        </p>
      )}
      {sync === 'error' && (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
          Usługa tłumaczeń zwróciła błąd (szczegóły w logach serwera). Spróbuj ponownie później.
        </p>
      )}
      {one(params.saved) && (
        <p className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm">Zapisano tłumaczenie.</p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {TRANSLATED_LOCALES.map((l) => (
          <Link
            key={l}
            href={hrefWith({ lang: l, page: '1' })}
            className={cn(
              'rounded-sm border px-3 py-1.5 text-sm font-semibold',
              l === locale ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary',
            )}
          >
            {LOCALE_LABELS[l].name}
          </Link>
        ))}
        <span className="ml-2 text-sm text-muted-foreground">
          {sources.length} tekstów · bez tłumaczenia: {missingCount}
        </span>
        {missingCount > 0 && (
          <Link
            href={`${ADMIN_PATH}/tlumaczenia/nowe`}
            className="ml-auto rounded-sm bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:opacity-90"
          >
            Nowe teksty: przejrzyj propozycje
          </Link>
        )}
        {provider && missingCount > 0 && (
          <form action={translateMissing}>
            {returnFields}
            <button type="submit" className="rounded-sm border border-border px-4 py-2 text-sm font-semibold hover:border-primary">
              Przetłumacz wszystkie brakujące bez przeglądu
            </button>
          </form>
        )}
      </div>

      <form method="get" className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="lang" value={locale} />
        <label className="flex flex-col gap-1 text-sm">
          Szukaj
          <input
            name="q"
            defaultValue={q}
            placeholder="fragment tekstu"
            className="h-9 w-64 rounded-sm border border-border bg-background px-3"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Pokaż
          <select name="status" defaultValue={status} className="h-9 rounded-sm border border-border bg-background px-2">
            {Object.entries(STATUSES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="h-9 rounded-sm border border-border px-4 text-sm font-semibold hover:border-primary">
          Filtruj
        </button>
      </form>

      <ul className="flex flex-col gap-3">
        {visible.map((item) => (
          <li key={item.source} className="rounded-md border border-border bg-card p-4">
            <form action={saveTranslation} className="grid gap-3 lg:grid-cols-2">
              {returnFields}
              <input type="hidden" name="source" value={item.source} />
              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Polski</span>
                <p className="whitespace-pre-wrap break-words text-sm">{item.source}</p>
              </div>
              <div className="flex flex-col gap-2">
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {LOCALE_LABELS[locale].name}
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[11px] normal-case tracking-normal',
                      item.state === 'missing' && 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
                      item.state === 'auto' && 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
                      item.state === 'manual' && 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
                    )}
                  >
                    {STATUSES[item.state]}
                  </span>
                </span>
                <textarea
                  name="text"
                  defaultValue={item.text}
                  rows={Math.min(10, Math.max(2, Math.ceil(item.source.length / 70)))}
                  className="w-full rounded-sm border border-border bg-background px-3 py-2 text-sm"
                />
                <div className="flex flex-wrap gap-2">
                  <button type="submit" className="rounded-sm bg-primary px-3 py-1.5 text-sm font-bold text-primary-foreground hover:opacity-90">
                    Zapisz
                  </button>
                  {item.state !== 'missing' && (
                    <button
                      type="submit"
                      formAction={resetTranslation}
                      className="rounded-sm border border-border px-3 py-1.5 text-sm hover:border-primary"
                    >
                      Usuń tłumaczenie
                    </button>
                  )}
                </div>
              </div>
            </form>
          </li>
        ))}
        {visible.length === 0 && <p className="text-muted-foreground">Brak tekstów dla wybranych filtrów.</p>}
      </ul>

      {pages > 1 && (
        <nav className="flex flex-wrap items-center gap-2 text-sm" aria-label="Strony listy">
          {current > 1 && (
            <Link href={hrefWith({ page: String(current - 1) })} className="rounded-sm border border-border px-3 py-1.5 hover:border-primary">
              ← Poprzednia
            </Link>
          )}
          <span className="text-muted-foreground">
            Strona {current} z {pages}
          </span>
          {current < pages && (
            <Link href={hrefWith({ page: String(current + 1) })} className="rounded-sm border border-border px-3 py-1.5 hover:border-primary">
              Następna →
            </Link>
          )}
        </nav>
      )}
    </div>
  )
}
