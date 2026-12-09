import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import '../globals.css'
import { exo } from '@/lib/fonts'
import { Navbar } from '@/components/site/navbar'
import { Footer } from '@/components/site/footer'
import { BackToTop } from '@/components/site/back-to-top'
import { PageMotion } from '@/components/site/page-motion'
import { SplashScreen } from '@/components/site/splash-screen'
import { I18nProvider } from '@/components/site/i18n-provider'
import { NOSCRIPT_STYLE } from '@/lib/csp'
import { LOCALE_LABELS, LOCALES } from '@/lib/i18n/config'
import { getT, getUiDictionary, initLocale } from '@/lib/i18n/server'

// Strony publiczne są statyczne (ISR): gotowy HTML trafia do cache Next.js i jest
// odświeżany co REVALIDATE_SECONDS (lib/cms-cache.ts) albo od razu po zapisie w panelu CMS
// (updateTag). CSP bez nonce (lib/csp.ts), więc nic nie wymusza renderowania per żądanie.
export const revalidate = 300

/** Każdy język to osobny zestaw statycznych stron (/pl/… jest pod adresami bez prefiksu). */
export function generateStaticParams() {
  return LOCALES.map((locale) => ({ lang: locale }))
}

// Bez `dynamicParams = false`: ta opcja przechodzi na podstrony ([slug], [year]), które przy
// buildzie nie mają listy ścieżek (generateStaticParams zwraca []), więc każda z nich dawała 404.
// Nieznany język i tak kończy się 404 (initLocale wywołuje notFound()).

const siteUrl = process.env.BETTER_AUTH_URL ?? process.env.RENDER_EXTERNAL_URL ?? 'http://localhost:3000'
const siteName = 'Iron Warriors'

type LayoutProps = { children: React.ReactNode; params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: Omit<LayoutProps, 'children'>): Promise<Metadata> {
  const locale = await initLocale(params)
  const t = await getT()
  const title = `${siteName} – ${t('Rekordziści polski w jeździe na kropelkę benzyny')}`
  const description = t(
    'Iron Warriors – studenckie koło naukowe Politechniki Łódzkiej budujące superoszczędne bolidy Eco Arrow. Rekord Polski: 837 km/l benzyny i 2267 km/l w kategorii elektrycznej.',
  )
  const og = LOCALE_LABELS[locale].og
  return {
    metadataBase: new URL(siteUrl),
    title: { default: title, template: `%s – ${siteName}` },
    description,
    applicationName: siteName,
    openGraph: {
      type: 'website',
      locale: og,
      alternateLocale: LOCALES.map((l) => LOCALE_LABELS[l].og).filter((value) => value !== og),
      siteName,
      url: siteUrl,
      title,
      description,
      images: [{ url: '/images/eco-arrow-3-2.jpg', width: 1200, height: 800, alt: t('Bolid Eco Arrow') }],
    },
    twitter: {
      card: 'summary_large_image',
      title: siteName,
      description,
      images: ['/images/eco-arrow-3-2.jpg'],
    },
    icons: { icon: '/images/logo-iron-warriors-svg.svg' },
  }
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#171616',
}

export default async function SiteLayout({ children, params }: LayoutProps) {
  const locale = await initLocale(params)
  const dictionary = await getUiDictionary(locale)

  return (
    <html lang={locale} className={`site ${exo.variable}`}>
      <body className="antialiased">
        <I18nProvider locale={locale} dictionary={dictionary}>
          <SplashScreen />
          {/* Bez JavaScriptu ekran ładowania nie zniknie sam, więc go nie pokazujemy. */}
          <noscript>
            <style>{NOSCRIPT_STYLE}</style>
          </noscript>
          <Navbar />
          <main className="pt-[100px] min-[768px]:pt-[118px] min-[1200px]:pt-[142px]">
            <PageMotion>{children}</PageMotion>
          </main>
          <Footer />
          <BackToTop />
        </I18nProvider>
        {process.env.NODE_ENV === 'production' && process.env.VERCEL && <Analytics />}
      </body>
    </html>
  )
}

