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
  const team = await getContent('team-years', year)
  const t = await getT()
  return {
    title: typeof team.label === 'string' ? team.label : t('Zespół'),
    alternates: await alternatesFor(`/zespol/${year}`),
  }
}

export default async function TeamPage({ params }: Props) {
  await initLocale(params)
  const { year } = await params
  const [team, t] = await Promise.all([getContent('team-years', year), getT()])
  const blocks = parseBlocks(team.blocks)
  if (!team.label && blocks.length === 0) notFound()
  const hasH1 = blocks.some(
    (block) =>
      block.type === 'hero' ||
      block.type === 'pageHeader' ||
      block.type === 'teamSeason' ||
      (block.type === 'heading' && blockStr(block, 'level') === 'h1'),
  )

  return (
    <div className="flex flex-col">
      {!hasH1 && <h1 className="sr-only">{String(team.label) || t('Zespół')}</h1>}
      <BlockRenderer blocks={blocks} />
    </div>
  )
}
