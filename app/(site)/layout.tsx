import { Navbar } from '@/components/site/navbar'
import { Footer } from '@/components/site/footer'
import { BackToTop } from '@/components/site/back-to-top'
import { PageMotion } from '@/components/site/page-motion'
import { SplashScreen } from '@/components/site/splash-screen'
import { NOSCRIPT_STYLE } from '@/lib/csp'

// Strony publiczne są statyczne (ISR): gotowy HTML trafia do cache Next.js i jest
// odświeżany co REVALIDATE_SECONDS (lib/cms-cache.ts) albo od razu po zapisie w panelu CMS
// (updateTag). CSP bez nonce (lib/csp.ts), więc nic nie wymusza renderowania per żądanie.
export const revalidate = 300

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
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
    </>
  )
}
