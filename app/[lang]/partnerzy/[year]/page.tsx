import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { BlockRenderer } from '@/components/site/block-renderer'
import { blockStr, parseBlocks } from '@/lib/blocks'
import { getContent } from '@/lib/content'
import { alternatesFor, getT, initLocale } from '@/lib/i18n/server'

type Props = { params: Promise<{ lang: string; year: string }> }

// Bez listy ścieżek przy buildzie (build nie łączy się z bazą): każda strona powstaje
// przy pierwszym wejściu i trafia do cache (ISR), jak pozostałe strony publiczne.
export async function generateStaticParams() {
  return []
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await initLocale(params)
  const { year } = await params
  const t = await getT()
  return { title: `${t('Partnerzy')} ${year}`, alternates: await alternatesFor(`/partnerzy/${year}`) }
}

export default async function PartnersPage({ params }: Props) {
  await initLocale(params)
  const year = (await params).year
  const settings = await getContent('partner-years', year)
  const blocks = parseBlocks(settings.blocks)
  if (!settings.background && blocks.length === 0) notFound()
  const hasH1 = blocks.some(
    (block) =>
      block.type === 'hero' ||
      block.type === 'pageHeader' ||
      block.type === 'partnerSeason' ||
      (block.type === 'heading' && blockStr(block, 'level') === 'h1'),
  )

  return (
    <div className="flex flex-col">
      {!hasH1 && <h1 className="sr-only">Partnerzy {year}</h1>}
      <BlockRenderer blocks={blocks} />
    </div>
  )
}
