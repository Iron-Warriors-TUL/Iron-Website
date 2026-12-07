import Link from '@/components/site/link'
import { getT } from '@/lib/i18n/server'

export default async function NotFound() {
  const t = await getT()
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
      <p className="text-sm font-bold uppercase tracking-widest text-primary">{t('Błąd 404')}</p>
      <h1 className="text-balance text-4xl font-bold md:text-6xl">{t('Nie znaleziono strony')}</h1>
      <p className="max-w-md text-muted-foreground">
        {t('Strona, której szukasz, nie istnieje lub została przeniesiona.')}
      </p>
      <Link
        href="/"
        className="rounded-sm bg-primary px-6 py-3 text-sm font-bold uppercase tracking-wide text-primary-foreground transition-opacity hover:opacity-90"
      >
        {t('Wróć na stronę główną')}
      </Link>
    </main>
  )
}
