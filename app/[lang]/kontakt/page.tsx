import type { Metadata } from 'next'
import { BlockRenderer } from '@/components/site/block-renderer'
import { getContent } from '@/lib/content'
import { blockStr, parseBlocks } from '@/lib/blocks'
import { getT, initLocale, pageMetadata } from '@/lib/i18n/server'

type LangProps = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: LangProps): Promise<Metadata> {
  await initLocale(params)
  return pageMetadata('Kontakt', '/kontakt')
}

export default async function ContactPage({ params }: LangProps) {
  await initLocale(params)
  const t = await getT()
  const contact = await getContent('contact')
  const blocks = parseBlocks(contact.blocks)
  const hasH1 = blocks.some(
    (block) =>
      block.type === 'hero' ||
      block.type === 'pageHeader' ||
      block.type === 'contact' ||
      (block.type === 'heading' && blockStr(block, 'level') === 'h1'),
  )

  return (
    <div className="flex flex-col">
      {!hasH1 && <h1 className="sr-only">{String(contact.title || t('Kontakt'))}</h1>}
      <BlockRenderer blocks={blocks} />
    </div>
  )
}
