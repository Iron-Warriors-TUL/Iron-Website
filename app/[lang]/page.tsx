import { getContent } from '@/lib/content'
import { BlockRenderer } from '@/components/site/block-renderer'
import type { Metadata } from 'next'
import { blockStr, parseBlocks } from '@/lib/blocks'
import { alternatesFor, getT, initLocale } from '@/lib/i18n/server'

type LangProps = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: LangProps): Promise<Metadata> {
  await initLocale(params)
  return { alternates: await alternatesFor('/') }
}

export default async function HomePage({ params }: LangProps) {
  await initLocale(params)
  const [home, t] = await Promise.all([getContent('home'), getT()])
  const blocks = parseBlocks(home.blocks)
  const hasH1 = blocks.some(
    (block) => block.type === 'hero' || (block.type === 'heading' && blockStr(block, 'level') === 'h1'),
  )

  return (
    <div className="flex flex-col">
      {!hasH1 && <h1 className="sr-only">{String(home.heroTitle || t('Iron Warriors Team'))}</h1>}
      <BlockRenderer blocks={blocks} />
    </div>
  )
}
