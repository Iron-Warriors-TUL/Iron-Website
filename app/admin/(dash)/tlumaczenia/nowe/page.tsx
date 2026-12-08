import Link from 'next/link'
import { ADMIN_PATH, requireCmsPage } from '@/lib/admin'
import { LOCALE_LABELS } from '@/lib/i18n/config'
import { getMissingTexts, suggestTranslations } from '@/lib/i18n/review'
import { saveReviewed } from '@/app/admin/translation-actions'

export const metadata = { title: 'Nowe teksty do tłumaczenia' }

/** Tyle tekstów naraz: każdy wymaga propozycji z usługi tłumaczeń. */
const BATCH = 20

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? ''

export default async function ReviewTranslationsPage({ searchParams }: Props) {
  await requireCmsPage()
  const params = await searchParams
  const all = await getMissingTexts()
  const start = Math.min(Math.max(0, Number(one(params.start)) || 0), Math.max(0, all.length - 1))
  const items = all.slice(start, start + BATCH)
  const suggestions = await suggestTranslations(items)
  const saved = one(params.saved)
  const base = `${ADMIN_PATH}/tlumaczenia/nowe`

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href={`${ADMIN_PATH}/tlumaczenia`} className="text-sm text-muted-foreground hover:text-primary">
          ← Wszystkie tłumaczenia
        </Link>
        <h1 className="text-3xl font-bold">Nowe teksty do tłumaczenia</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Te teksty pojawiły się na stronie i nie mają jeszcze tłumaczenia
          {suggestions.provider ? '. Pola wypełniliśmy propozycjami z DeepL' : ''}. Popraw, co chcesz, i zapisz
          pojedynczo albo „Zaakceptuj wszystkie”. Zapisane tłumaczenia są traktowane jak ręczne: nic ich później nie
          nadpisze. Zaznacz „Pomiń”, żeby na razie nie tłumaczyć tekstu: strona pokaże wtedy wersję polską, a tekst
          zostanie na tej liście.
        </p>
      </div>

      {saved && (
        <p className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm">
          Zapisano tłumaczeń: {saved}.
        </p>
      )}
      {!suggestions.provider && (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
          Brak klucza <code>DEEPL_API_KEY</code>: pola są puste, tłumaczenia wpisz ręcznie.
        </p>
      )}
      {suggestions.error && (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
          Usługa tłumaczeń zwróciła błąd ({suggestions.error}). Część propozycji może być pusta.
        </p>
      )}

      {items.length === 0 ? (
        <p className="rounded-md border border-border bg-card p-6 text-center text-muted-foreground">
          Wszystkie teksty mają tłumaczenia.
        </p>
      ) : (
        <form action={saveReviewed} className="flex flex-col gap-4">
          <input type="hidden" name="count" value={items.length} />
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-muted-foreground">
              Teksty {start + 1}–{start + items.length} z {all.length}
            </span>
            <button
              type="submit"
              className="ml-auto rounded-sm bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:opacity-90"
            >
              Zaakceptuj wszystkie (bez pominiętych)
            </button>
          </div>

          <ul className="flex flex-col gap-3">
            {items.map((item, i) => (
              <li key={item.source} className="rounded-md border border-border bg-card p-4">
                <input type="hidden" name={`src_${i}`} value={item.source} />
                <div className="grid gap-4 lg:grid-cols-3">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Polski</span>
                    <p className="whitespace-pre-wrap break-words text-sm">{item.source}</p>
                  </div>
                  {item.locales.map((locale) => (
                    <label key={locale} className="flex flex-col gap-1">
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {LOCALE_LABELS[locale].name}
                      </span>
                      <textarea
                        name={`${locale}_${i}`}
                        defaultValue={suggestions.byLocale[locale]?.get(item.source) ?? ''}
                        rows={Math.min(10, Math.max(2, Math.ceil(item.source.length / 60)))}
                        className="w-full rounded-sm border border-border bg-background px-3 py-2 text-sm"
                      />
                    </label>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    name="only"
                    value={i}
                    className="rounded-sm border border-primary px-3 py-1.5 text-sm font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                  >
                    Zapisz ten tekst
                  </button>
                  <label className="flex items-center gap-2 text-sm text-muted-foreground">
                    <input type="checkbox" name={`skip_${i}`} className="size-4" />
                    Pomiń
                  </label>
                </div>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-3">
            {start > 0 && (
              <Link href={`${base}?start=${Math.max(0, start - BATCH)}`} className="rounded-sm border border-border px-3 py-1.5 text-sm hover:border-primary">
                ← Poprzednie
              </Link>
            )}
            {start + BATCH < all.length && (
              <Link href={`${base}?start=${start + BATCH}`} className="rounded-sm border border-border px-3 py-1.5 text-sm hover:border-primary">
                Następne →
              </Link>
            )}
            <button
              type="submit"
              className="ml-auto rounded-sm bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:opacity-90"
            >
              Zaakceptuj wszystkie (bez pominiętych)
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
