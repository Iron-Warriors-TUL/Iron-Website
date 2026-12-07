import 'server-only'
import { and, asc, desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { navItems, posts, projects, vehicles, type NavItem } from '@/lib/db/schema'
import { buildNavTree } from '@/lib/navigation'
import { cmsCache } from '@/lib/cms-cache'

export type NavNode = ReturnType<typeof buildNavTree<NavItem>>[number]

// Zapytania są w cache danych Next.js (lib/cms-cache.ts): strona nie odpytuje bazy przy
// każdej odsłonie, a panel CMS unieważnia cache po każdym zapisie.

const readNavItems = cmsCache('nav-items', () =>
  db.select().from(navItems).orderBy(asc(navItems.sortOrder), asc(navItems.id)),
  [],
)

export async function getNavTree(): Promise<NavNode[]> {
  return buildNavTree(await readNavItems())
}

export const getVehicles = cmsCache('vehicles', () =>
  db.select().from(vehicles).orderBy(asc(vehicles.sortOrder), desc(vehicles.debutYear)),
  [],
)

export const getVehicle = cmsCache('vehicle', async (slug: string) => {
  const [row] = await db.select().from(vehicles).where(eq(vehicles.slug, slug)).limit(1)
  return row ?? null
}, null)

export const getProjects = cmsCache('projects', () =>
  db.select().from(projects).orderBy(asc(projects.sortOrder), desc(projects.period)),
  [],
)

export const getPublishedPosts = cmsCache('published-posts', (limit?: number) => {
  const q = db
    .select()
    .from(posts)
    .where(eq(posts.published, true))
    .orderBy(desc(posts.publishedAt), desc(posts.id))
  return limit ? q.limit(limit) : q
}, [])

export const getPublishedPost = cmsCache('published-post', async (slug: string) => {
  const [row] = await db
    .select()
    .from(posts)
    .where(and(eq(posts.slug, slug), eq(posts.published, true)))
    .limit(1)
  return row ?? null
}, null)
