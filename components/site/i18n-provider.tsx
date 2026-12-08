'use client'

import { createContext, useContext, useMemo } from 'react'
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/config'
import { makeT, type UiDictionary } from '@/lib/i18n/ui'

type I18nValue = { locale: Locale; dictionary: UiDictionary }

const I18nContext = createContext<I18nValue>({ locale: DEFAULT_LOCALE, dictionary: {} })

/** Język i stałe napisy strony dla komponentów klienckich (ustawiane w app/[lang]/layout.tsx). */
export function I18nProvider({ locale, dictionary, children }: I18nValue & { children: React.ReactNode }) {
  const value = useMemo(() => ({ locale, dictionary }), [locale, dictionary])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useLocale(): Locale {
  return useContext(I18nContext).locale
}

export function useT() {
  const { dictionary } = useContext(I18nContext)
  return useMemo(() => makeT(dictionary), [dictionary])
}
