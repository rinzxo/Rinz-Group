import { useMemo } from 'react'
import { getUiText, formatUiText } from './ui'
import { useLocale } from '../context/LocaleContext'

export function useUiText() {
  const { locale, setLocale } = useLocale()

  const strings = useMemo(() => getUiText(locale), [locale])
  const t = (key: keyof typeof strings, params?: Record<string, string>) =>
    params ? formatUiText(strings[key], params) : strings[key]

  return {
    locale,
    setLocale,
    strings,
    t,
  }
}
