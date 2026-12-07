import type { Metadata } from 'next'
import { BlockRenderer } from '@/components/site/block-renderer'
import { getContent } from '@/lib/content'
import { blockStr, parseBlocks } from '@/lib/blocks'
import { getT, initLocale, pageMetadata } from '@/lib/i18n/server'

type LangProps = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: LangProps): Promise<Metadata> {
  await initLocale(params)
  return pageMetadata('Blog', '/blog')
}

export default async function BlogPage({ params }: LangProps) {
  await initLocale(params)
  const t = await getT()
  const page = await getContent('blog-list')
  const blocks = parseBlocks(page.blocks)
  const hasH1 = blocks.some(
    (block) =>
      block.type === 'hero' ||
      block.type === 'pageHeader' ||
      block.type === 'postList' ||
      (block.type === 'heading' && blockStr(block, 'level') === 'h1'),
  )

  return (
    <div className="flex flex-col">
      {!hasH1 && <h1 className="sr-only">{t('Blog')}</h1>}
      <BlockRenderer blocks={blocks} />
    </div>
  )
}
