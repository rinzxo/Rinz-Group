import type { CSSProperties } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { PageBuilder } from '../components/PageBuilder'
import { MagneticButton } from '../components/MagneticButton'
import { useUiText } from '../i18n/useUiText'
import { normalizeEntrySite } from '../lib/siteBuilder'
import type { PortfolioEntry } from '../types/portfolio'

type BusinessDetailProps = {
  entry: PortfolioEntry
  rootDomain: string
}

function extractPathSlug(pathname: string) {
  const segment = pathname.replace(/^\/+|\/+$/g, '').split('/')[0] ?? ''
  return segment
}

export function BusinessDetail({ entry, rootDomain }: BusinessDetailProps) {
  const { locale, setLocale, strings } = useUiText()
  const site = useMemo(() => normalizeEntrySite(entry), [entry])
  const [pathname, setPathname] = useState(window.location.pathname)
  const pathSlug = extractPathSlug(pathname)

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const currentPage =
    site.pages.find((page) => (page.is_home ? pathSlug === '' : page.slug === pathSlug)) ??
    site.pages.find((page) => page.is_home) ??
    site.pages[0]

  const wrapperStyle = {
    ['--primary-color' as const]: site.site_settings.primary_color,
    ['--font-heading' as const]: site.site_settings.font_heading,
    ['--font-body' as const]: site.site_settings.font_body,
    ['--site-radius' as const]: site.site_settings.site_radius,
    ['--background-color' as const]: site.site_settings.background_color,
    ['--text-color' as const]: site.site_settings.text_color,
    ['--muted-text-color' as const]: site.site_settings.muted_text_color,
    fontFamily: 'var(--font-body)',
  } as CSSProperties

  const themeMode = site.site_settings.mode
  const navigateTo = (nextSlug: string) => {
    const nextPath = nextSlug ? `/${nextSlug}` : '/'
    window.history.pushState({}, '', nextPath)
    setPathname(nextPath)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const navPages = site.pages.filter((page) => page.show_in_nav)

  return (
    <main
      className={`relative min-h-screen overflow-hidden ${
        themeMode === 'light' ? 'bg-[var(--background-color,#f6f4ef)] text-black' : 'bg-[var(--background-color,#000000)] text-white'
      }`}
      style={wrapperStyle}
    >
      <div className={`pointer-events-none absolute inset-0 ${themeMode === 'light' ? 'bg-[radial-gradient(circle_at_top,_rgba(0,0,0,0.07),_transparent_38%)]' : 'bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.10),_transparent_38%)]'}`} />

      <div className="mx-auto max-w-7xl px-6 py-6 sm:px-10 lg:px-12">
        <nav
          className={`sticky top-[calc(0.875rem+var(--safe-area-top))] z-40 rounded-[999px] border px-4 py-3 backdrop-blur-xl ${
            themeMode === 'light' ? 'border-black/10 bg-white/80 text-black' : 'border-white/10 bg-black/60 text-white'
          }`}
        >
          <div className="flex flex-wrap items-center gap-4 lg:justify-between">
            <button type="button" onClick={() => navigateTo('')} className="font-[var(--font-heading)] text-lg tracking-[0.18em] uppercase">
              {site.site_settings.brand_name}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {navPages.map((page) => {
                const isActive = page.id === currentPage.id
                return (
                  <button
                    key={page.id}
                    type="button"
                    onClick={() => navigateTo(page.slug)}
                    className={`rounded-full px-4 py-2 text-xs tracking-[0.25em] uppercase transition-colors ${
                      isActive
                        ? themeMode === 'light'
                          ? 'bg-black text-white'
                          : 'bg-white text-black'
                        : themeMode === 'light'
                          ? 'text-black/65 hover:bg-black/8'
                          : 'text-white/65 hover:bg-white/8'
                    }`}
                  >
                    {page.title}
                  </button>
                )
              })}
            </div>

            <div className="flex items-center gap-3">
              <div className={`flex rounded-full border px-1 ${themeMode === 'light' ? 'border-black/10 bg-black/4' : 'border-white/10 bg-white/6'}`}>
                <button
                  type="button"
                  onClick={() => setLocale('id')}
                  className={`rounded-full px-3 py-2 text-[10px] tracking-[0.24em] uppercase transition-colors ${
                    locale === 'id'
                      ? themeMode === 'light'
                        ? 'bg-black text-white'
                        : 'bg-white text-black'
                      : themeMode === 'light'
                        ? 'text-black/60 hover:text-black'
                        : 'text-white/62 hover:text-white'
                  }`}
                >
                  {strings.indonesian}
                </button>
                <button
                  type="button"
                  onClick={() => setLocale('en')}
                  className={`rounded-full px-3 py-2 text-[10px] tracking-[0.24em] uppercase transition-colors ${
                    locale === 'en'
                      ? themeMode === 'light'
                        ? 'bg-black text-white'
                        : 'bg-white text-black'
                      : themeMode === 'light'
                        ? 'text-black/60 hover:text-black'
                        : 'text-white/62 hover:text-white'
                  }`}
                >
                  {strings.english}
                </button>
              </div>
              <MagneticButton href={`https://${rootDomain}`} variant={themeMode === 'light' ? 'ghost' : 'light'}>
                {strings.hub}
              </MagneticButton>
              {site.nav_config.show_cta ? (
                <MagneticButton
                  href={site.nav_config.cta_url}
                  variant={themeMode === 'light' ? 'light' : 'ghost'}
                >
                  {site.nav_config.cta_label}
                </MagneticButton>
              ) : null}
            </div>
          </div>
        </nav>

        <section className="pt-5 pb-12">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentPage.id}
              initial={{ opacity: 0, y: site.site_settings.animation_preset === 'slide-elevation' ? 28 : 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: site.site_settings.animation_preset === 'soft-fade' ? 0 : -14 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            >
              <PageBuilder entry={site} page={currentPage} />
            </motion.div>
          </AnimatePresence>
        </section>

        <footer
          className={`mb-8 rounded-[var(--site-radius)] border p-6 sm:p-8 ${
            themeMode === 'light' ? 'border-black/10 bg-black/[0.04]' : 'border-white/10 bg-white/4'
          }`}
        >
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p className={`text-xs tracking-[0.35em] uppercase ${themeMode === 'light' ? 'text-black/45' : 'text-white/45'}`}>
                {strings.footer}
              </p>
              <h2 className="mt-3 font-[var(--font-heading)] text-3xl tracking-[-0.04em]">
                {site.site_settings.brand_name}
              </h2>
              <p className={`mt-3 max-w-2xl text-sm leading-8 ${themeMode === 'light' ? 'text-black/66' : 'text-white/66'}`}>
                {site.footer_config.tagline}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              {site.footer_config.cta_label && site.footer_config.cta_url ? (
                <MagneticButton href={site.footer_config.cta_url}>
                  {site.footer_config.cta_label}
                </MagneticButton>
              ) : null}
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
            <p className={`text-xs tracking-[0.25em] uppercase ${themeMode === 'light' ? 'text-black/45' : 'text-white/45'}`}>
              {site.footer_config.copyright}
            </p>
            {site.footer_config.show_socials ? (
              <div className="flex flex-wrap gap-3">
                {Object.entries(site.social_links).map(([label, href]) => (
                  <a
                    key={label}
                    href={href}
                    className={`text-xs tracking-[0.2em] uppercase ${themeMode === 'light' ? 'text-black/60' : 'text-white/60'}`}
                  >
                    {label}
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        </footer>
      </div>
    </main>
  )
}
