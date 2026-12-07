'use client'

import NextLink from 'next/link'
import type { ComponentProps } from 'react'
import { localizeHref } from '@/lib/i18n/config'
import { useLocale } from '@/components/site/i18n-provider'

/**
 * next/link z prefiksem języka bieżącej strony: `/bolidy` na stronie angielskiej
 * prowadzi do `/en/bolidy`. Linki zewnętrzne, kotwice i pliki zostają bez zmian.
 */
export default function Link({ href, ...props }: ComponentProps<typeof NextLink>) {
  const locale = useLocale()
  const target = typeof href === 'string' ? localizeHref(href, locale) : href
  return <NextLink href={target} {...props} />
}
