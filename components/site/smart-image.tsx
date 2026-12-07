import Image from 'next/image'
import { cn } from '@/lib/utils'

/** Jakość zdjęć w optymalizatorze (musi być na liście images.qualities w next.config.mjs). */
const PHOTO_QUALITY = 85

type BaseProps = {
  src: string
  alt: string
  className?: string
  sizes?: string
  priority?: boolean
}

/**
 * Obrazy z CMS w bucketcie Blob mają w treści adres /api/media?pathname=cms/<uuid>.jpg.
 * Optymalizator next/image nie przyjmuje lokalnych adresów z zapytaniem, więc zamieniamy
 * go na równoważny /api/media/cms/<uuid>.jpg (zob. app/api/media/[...path]/route.ts).
 */
function normalizeSrc(src: string) {
  const match = /^\/api\/media\?pathname=([^&#]+)$/.exec(src)
  if (!match) return src
  const pathname = decodeURIComponent(match[1])
  return /^cms\/[a-f0-9-]{36}\.(jpg|png|webp|avif)$/.test(pathname) ? `/api/media/${pathname}` : src
}

/**
 * Pomijamy optymalizację tylko tam, gdzie nie ma sensu albo nie jest dozwolona:
 * zewnętrzne adresy, data:/blob:, SVG i lokalne adresy z zapytaniem. Obrazy z CMS
 * (/api/uploads/..., /api/media/cms/...) przechodzą przez optymalizator, dzięki czemu
 * telefon dostaje wersję w swoim rozmiarze zamiast pełnego pliku do 4 MB.
 */
const shouldSkipOptimization = (src: string) =>
  /^https?:\/\//.test(src) ||
  /^(data|blob):/i.test(src) ||
  src.includes('?') ||
  src.toLowerCase().endsWith('.svg')

/** Obraz wypełniający pozycjonowany (relative) kontener – do tłów i kafli. */
export function FillImage({
  src,
  alt,
  className,
  sizes = '100vw',
  priority,
  zIndex,
}: BaseProps & { zIndex?: number }) {
  if (!src) return null
  src = normalizeSrc(src)
  return (
    <div className="pointer-events-none absolute inset-0" style={zIndex === undefined ? undefined : { zIndex }}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        quality={PHOTO_QUALITY}
        unoptimized={shouldSkipOptimization(src)}
        className={cn('object-cover', className)}
      />
    </div>
  )
}

/** Obraz o ustawionych wymiarach – do logo i podglądów w panelu. */
export function FixedImage({
  src,
  alt,
  className,
  width = 1200,
  height = 800,
  sizes = '100vw',
  priority,
}: BaseProps & { width?: number; height?: number }) {
  if (!src) return null
  src = normalizeSrc(src)
  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      priority={priority}
      quality={PHOTO_QUALITY}
      unoptimized={shouldSkipOptimization(src)}
      className={cn('h-auto w-full', className)}
    />
  )
}
