import Link from '@/components/site/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { ArrowLeft } from 'lucide-react'
import { getPublishedPost } from '@/lib/data'
import { BlockRenderer } from '@/components/site/block-renderer'
import { formatDate } from '@/components/site/post-card'
import { FillImage } from '@/components/site/smart-image'
import { parseBlocks } from '@/lib/blocks'
import { postBlocks } from '@/lib/entity-blocks'
import { alternatesFor, getLocale, getT, initLocale } from '@/lib/i18n/server'

type Props = { params: Promise<{ lang: string; slug: string }> }

// Bez listy ścieżek przy buildzie (build nie łączy się z bazą): każda strona powstaje
// przy pierwszym wejściu i trafia do cache (ISR), jak pozostałe strony publiczne.
export async function generateStaticParams() {
  return []
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await initLocale(params)
  const p = await getPublishedPost((await params).slug)
  const t = await getT()
  return {
    title: p?.title ?? t('Blog'),
    description: p?.excerpt || undefined,
    alternates: await alternatesFor(`/blog/${(await params).slug}`),
  }
}

export default async function PostPage({ params }: Props) {
  await initLocale(params)
  const post = await getPublishedPost((await params).slug)
  if (!post) notFound()
  const [t, locale] = await Promise.all([getT(), getLocale()])

  const stored = parseBlocks(post.blocks)
  const blocks = stored.length > 0 ? stored : postBlocks(post)

  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-16 md:px-6">
      <Link href="/blog" className="inline-flex items-center gap-2 text-sm text-primary hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t('Wróć do bloga')}
      </Link>
      <header className="flex flex-col gap-3">
        <time dateTime={post.publishedAt.toISOString()} className="text-sm uppercase tracking-wider text-primary">
          {formatDate(post.publishedAt, locale)}
        </time>
        <h1 className="text-balance text-4xl font-bold md:text-5xl">{post.title}</h1>
      </header>
      {post.coverImage && (
        <div className="relative aspect-video w-full overflow-hidden rounded-md">
          <FillImage src={post.coverImage} alt="" sizes="(min-width: 768px) 768px, 100vw" />
        </div>
      )}
      <BlockRenderer blocks={blocks} />
    </article>
  )
}
