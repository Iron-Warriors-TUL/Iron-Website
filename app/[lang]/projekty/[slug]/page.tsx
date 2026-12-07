import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getProjects } from '@/lib/data'
import { getContent } from '@/lib/content'
import { BlockRenderer } from '@/components/site/block-renderer'
import { JoinCta } from '@/components/site/section'
import { FillImage } from '@/components/site/smart-image'
import { parseBlocks } from '@/lib/blocks'
import { projectBlocks } from '@/lib/entity-blocks'
import { ProjectTimeline, type TimelineYear } from '@/components/site/project-timeline'
import { alternatesFor, getT, initLocale } from '@/lib/i18n/server'

type Props = { params: Promise<{ lang: string; slug: string }> }

// Bez listy ścieżek przy buildzie (build nie łączy się z bazą): każda strona powstaje
// przy pierwszym wejściu i trafia do cache (ISR), jak pozostałe strony publiczne.
export async function generateStaticParams() {
  return []
}

const categoryBySlug: Record<string, string> = {
  mnisw: 'MNiSW',
  'rada-kol': 'Rada Kół Naukowych PŁ',
  'fundacja-pl': 'Fundacja Politechniki Łódzkiej',
  'miasto-lodz': 'Miasto Łódź',
}

async function getCategories() {
  const settings = await getContent('settings')
  const rows = Array.isArray(settings.projectCategories) ? (settings.projectCategories as unknown[][]) : []
  return rows.map((row) => ({
    slug: String(row[0] ?? ''),
    title: String(row[1] ?? ''),
    description: String(row[2] ?? ''),
    image: String(row[3] ?? ''),
  }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await initLocale(params)
  const { slug } = await params
  const category = (await getCategories()).find((c) => c.slug === slug)
  const t = await getT()
  return { title: category?.title ?? t('Projekty'), alternates: await alternatesFor(`/projekty/${slug}`) }
}

export default async function ProjectCategoryPage({ params }: Props) {
  await initLocale(params)
  const { slug } = await params
  const category = (await getCategories()).find((c) => c.slug === slug)
  if (!category || !categoryBySlug[slug]) notFound()
  const t = await getT()

  const projects = (await getProjects()).filter((p) => p.category === categoryBySlug[slug])

  // Oś czasu: pierwszy projekt z danym okresem realizacji dostaje kotwicę.
  const years: TimelineYear[] = []
  const anchorByIndex = new Map<number, string>()
  projects.forEach((project, index) => {
    const period = project.period.trim()
    const id = `rok-${period.replace(/[^0-9a-z]+/gi, '-')}`
    if (!period || years.some((y) => y.id === id)) return
    years.push({ id, label: period.replace(/\s*-\s*/g, '–') })
    anchorByIndex.set(index, id)
  })
  const showTimeline = years.length > 1

  return (
    <>
      {/* overflow-clip zamiast overflow-hidden: przy hidden oś czasu nie przykleja się (sticky). */}
      <section className="relative isolate overflow-clip pb-[50px] pt-[100px]">
        <FillImage src="/images/20221006-212150_resize.jpg" alt="" priority sizes="100vw" zIndex={-10} />
        <div className="absolute inset-0 -z-10 bg-[#fffffff2]" />
        <div className="mx-auto w-full max-w-[1140px] px-[10px] min-[1200px]:px-0">
          <h1 className="sr-only">{t('Projekty')}</h1>
          <h2 data-reveal className="pt-[10px] text-center text-[42px] font-semibold text-black md:text-[59px] md:leading-[59px]">
            {t('Projekty')}
          </h2>

          <div className={showTimeline ? 'mt-[50px] lg:grid lg:grid-cols-[120px_minmax(0,1fr)] lg:gap-x-8' : 'mt-[50px]'}>
            {showTimeline && <ProjectTimeline years={years} />}
            <div className="flex min-w-0 flex-col">
              {projects.map((project, index) => {
                const stored = parseBlocks(project.blocks)
                const blocks = stored.length > 0 ? stored : projectBlocks(project)
                return (
                  <div key={project.id} id={anchorByIndex.get(index)} className="scroll-mt-[170px] lg:scroll-mt-[130px]">
                    {index > 0 && <div className="my-[15px] h-[1.5px] w-full bg-[#999999]" />}
                    <BlockRenderer blocks={blocks} priority={false} />
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>
      <JoinCta />
    </>
  )
}
