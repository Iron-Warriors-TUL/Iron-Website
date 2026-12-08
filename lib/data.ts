import 'server-only'
import { and, asc, desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { navItems, posts, projects, vehicles, type NavItem } from '@/lib/db/schema'
import { buildNavTree } from '@/lib/navigation'
import { cmsCache } from '@/lib/cms-cache'
import { localize } from '@/lib/i18n/server'

export type NavNode = ReturnType<typeof buildNavTree<NavItem>>[number]

// Zapytania są w cache danych Next.js (lib/cms-cache.ts): strona nie odpytuje bazy przy
// każdej odsłonie, a panel CMS unieważnia cache po każdym zapisie. Wyniki są zwracane
// w języku bieżącej strony (lib/i18n/server.ts); w panelu zawsze po polsku.

/** Opakowuje zapytanie tak, by zwracało dane przetłumaczone na język bieżącej strony. */
function localized<A extends unknown[], R>(query: (...args: A) => Promise<R>) {
  return async (...args: A): Promise<R> => localize(await query(...args))
}

const readNavItems = cmsCache('nav-items', () =>
  db.select().from(navItems).orderBy(asc(navItems.sortOrder), asc(navItems.id)),
  [],
)

export async function getNavTree(): Promise<NavNode[]> {
  return localize(buildNavTree(await readNavItems()))
}

export const getVehicles = localized(cmsCache('vehicles', () =>
  db.select().from(vehicles).orderBy(asc(vehicles.sortOrder), desc(vehicles.debutYear)),
  [],
))

export const getVehicle = localized(cmsCache('vehicle', async (slug: string) => {
  const [row] = await db.select().from(vehicles).where(eq(vehicles.slug, slug)).limit(1)
  return row ?? null
}, null))

export const getProjects = localized(cmsCache('projects', () =>
  db.select().from(projects).orderBy(asc(projects.sortOrder), desc(projects.period)),
  [],
))

export const getPublishedPosts = localized(cmsCache('published-posts', (limit?: number) => {
  const q = db
    .select()
    .from(posts)
    .where(eq(posts.published, true))
    .orderBy(desc(posts.publishedAt), desc(posts.id))
  return limit ? q.limit(limit) : q
}, []))

export const getPublishedPost = localized(cmsCache('published-post', async (slug: string) => {
  const [row] = await db
    .select()
    .from(posts)
    .where(and(eq(posts.slug, slug), eq(posts.published, true)))
    .limit(1)
  return row ?? null
}, null))
