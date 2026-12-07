import { FixedImage } from './smart-image'
import { getT } from '@/lib/i18n/server'
import type { UiText } from '@/lib/i18n/ui'

const countryNames: Record<string, UiText> = {
  pl: 'Polska',
  fr: 'Francja',
  gb: 'Wielka Brytania',
  fi: 'Finlandia',
  nl: 'Holandia',
}

/** Flaga targetu: pole 133×100 px w wrapperze 168 px z ujemnymi marginesami widgetu. */
export async function CountryFlag({ code }: { code?: string }) {
  if (!code || !countryNames[code]) return null
  const t = await getT()

  return (
    <div
      className="-my-[35px] flex h-[168px] w-full items-center justify-center text-center"
      aria-label={t(countryNames[code])}
    >
      <FixedImage
        src={`/flags/${code}.svg`}
        alt=""
        width={133}
        height={100}
        sizes="133px"
        className="h-[100px] w-[133px] rounded-[2px] object-contain shadow-[0_0_0_1px_rgba(0,0,0,0.12),0_1px_3px_rgba(0,0,0,0.08)]"
      />
    </div>
  )
}
