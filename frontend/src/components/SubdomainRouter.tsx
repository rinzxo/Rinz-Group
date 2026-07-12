import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useUiText } from '../i18n/useUiText'
import { useSubdomain } from '../hooks/useSubdomain'
import { BusinessDetail } from '../pages/BusinessDetail'
import { NotFoundPage } from '../pages/NotFoundPage'
import { getPortfolioEntry } from '../services/portfolio'
import type { PortfolioEntry } from '../types/portfolio'
import { BusinessSiteSkeleton } from './Skeleton'

type ScreenState =
  | { status: 'loading' }
  | { status: 'business'; entry: PortfolioEntry }
  | { status: 'redirecting'; entry: PortfolioEntry }
  | { status: 'not-found' }
  | { status: 'error'; message: string }

function LoadingScreen() {
  return <BusinessSiteSkeleton />
}

function RedirectingScreen({ entry }: { entry: PortfolioEntry }) {
  const { strings } = useUiText()
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-panel rounded-[28px] px-8 py-6 text-center"
      >
        <p className="text-xs tracking-[0.35em] text-white/45 uppercase">{strings.redirecting}</p>
        <p className="mt-4 text-sm leading-7 text-white/68">
          {strings.openingProject.replace('{name}', entry.name)}
        </p>
      </motion.div>
    </div>
  )
}

function ErrorScreen({ message }: { message: string }) {
  const { strings } = useUiText()
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="glass-panel max-w-xl rounded-[28px] p-8 text-center">
        <p className="text-xs tracking-[0.35em] text-white/45 uppercase">{strings.dataError}</p>
        <p className="mt-4 text-sm leading-7 text-white/68">{message}</p>
      </div>
    </div>
  )
}

function normalizeExternalUrl(value?: string) {
  const trimmed = value?.trim()
  if (!trimmed) return ''
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith('//')) return `https:${trimmed}`
  return `https://${trimmed}`
}

export function SubdomainRouter() {
  const { slug, rootDomain } = useSubdomain()
  const { locale } = useUiText()
  const [screen, setScreen] = useState<ScreenState>({ status: 'loading' })

  useEffect(() => {
    let active = true

    const resolveView = async () => {
      setScreen({ status: 'loading' })

      try {
        const entry = await getPortfolioEntry(slug ?? '', locale)

        if (!active) {
          return
        }

        if (!entry) {
          setScreen({ status: 'not-found' })
          return
        }

        const externalUrl = normalizeExternalUrl(entry.external_url)

        if (entry.project_mode === 'external' && externalUrl) {
          setScreen({ status: 'redirecting', entry })
          window.location.replace(externalUrl)
          return
        }

        setScreen({ status: 'business', entry })
      } catch (error) {
        if (!active) {
          return
        }

        const message =
          error instanceof Error ? error.message : 'Unknown error while reading the backend API.'
        setScreen({ status: 'error', message })
      }
    }

    void resolveView()

    return () => {
      active = false
    }
  }, [locale, slug])

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={screen.status === 'business' ? slug : screen.status}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -14 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      >
        {screen.status === 'loading' ? <LoadingScreen /> : null}
        {screen.status === 'redirecting' ? <RedirectingScreen entry={screen.entry} /> : null}
        {screen.status === 'business' ? (
          <BusinessDetail entry={screen.entry} rootDomain={rootDomain} />
        ) : null}
        {screen.status === 'not-found' ? (
          <NotFoundPage attemptedSlug={slug} rootDomain={rootDomain} />
        ) : null}
        {screen.status === 'error' ? <ErrorScreen message={screen.message} /> : null}
      </motion.div>
    </AnimatePresence>
  )
}
