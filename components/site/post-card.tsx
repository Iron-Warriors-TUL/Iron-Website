import Link from '@/components/site/link'
import type { Post } from '@/lib/db/schema'
import { FillImage } from './smart-image'
import { LOCALE_LABELS, type Locale } from '@/lib/i18n/config'
import { getLocale } from '@/lib/i18n/server'

export const formatDate = (d: Date, locale: Locale = 'pl') =>
  new Intl.DateTimeFormat(LOCALE_LABELS[locale].intl, { day: 'numeric', month: 'long', year: 'numeric' }).format(d)

export async function PostCard({ post }: { post: Post }) {
  const locale = await getLocale()
  return (
    <article className="group flex flex-col overflow-hidden rounded-md bg-card">
      <Link href={`/blog/${post.slug}`} className="flex flex-1 flex-col">
        <div className="relative aspect-video w-full overflow-hidden">
          <FillImage
            src={post.coverImage ?? '/images/team-2.jpg'}
            alt=""
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="transition-transform duration-300 group-hover:scale-105"
          />
        </div>
        <div className="flex flex-1 flex-col gap-2 p-5">
          <time dateTime={post.publishedAt.toISOString()} className="text-xs uppercase tracking-wider text-primary">
            {formatDate(post.publishedAt, locale)}
          </time>
          <h3 className="text-xl font-bold group-hover:text-primary">{post.title}</h3>
          {post.excerpt && <p className="text-sm leading-relaxed text-muted-foreground">{post.excerpt}</p>}
        </div>
      </Link>
    </article>
  )
}
