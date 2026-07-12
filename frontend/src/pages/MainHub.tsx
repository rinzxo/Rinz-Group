import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CloudinaryImage } from '../components/CloudinaryImage'
import { PartnerLogoCloud } from '../components/PartnerLogoCloud'
import { MagneticButton } from '../components/MagneticButton'
import { PartnershipTiers } from '../components/PartnershipTiers'
import { Reveal } from '../components/Reveal'
import { useUiText } from '../i18n/useUiText'
import type { CompanyProfile, CoverageMap, NewsArticleSummary, PortfolioEntry } from '../types/portfolio'

type MainHubProps = {
  company: CompanyProfile
  coverageMap?: CoverageMap
  entries: PortfolioEntry[]
  featuredNews: NewsArticleSummary[]
  rootDomain: string
}

function formatEntryAddress(entry: PortfolioEntry, rootDomain: string) {
  const externalUrl = normalizeExternalUrl(entry.external_url)

  if (entry.project_mode === 'external' && externalUrl) {
    try {
      const parsed = new URL(externalUrl)
      return parsed.host + parsed.pathname.replace(/\/$/, '')
    } catch {
      return externalUrl
    }
  }

  return `${entry.slug}.${rootDomain}`
}

function normalizeExternalUrl(value?: string) {
  const trimmed = value?.trim()
  if (!trimmed) return ''
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith('//')) return `https:${trimmed}`
  return `https://${trimmed}`
}

function getEntryBannerPublicId(entry: PortfolioEntry) {
  return entry.banner_image_public_id?.trim() || `${entry.cloudinary_folder_path}/hero`
}

function EntryCard({
  entry,
  rootDomain,
  compact = false,
}: {
  entry: PortfolioEntry
  rootDomain: string
  compact?: boolean
  }) {
  const { strings } = useUiText()
  const externalUrl = normalizeExternalUrl(entry.external_url)
  const isExternal = entry.project_mode === 'external' && Boolean(externalUrl)
  const subdomainUrl = `https://${entry.slug}.${rootDomain}`
  const cardHref = isExternal ? externalUrl || subdomainUrl : subdomainUrl
  const ctaLabel = isExternal ? entry.external_cta_label || strings.visitProject : strings.explore
  const kindLabel = entry.kind === 'business' ? strings.business : strings.partner
  const addressLabel = formatEntryAddress(entry, rootDomain)

  return (
    <div
      className={`glass-panel group relative overflow-hidden rounded-[28px] ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.18),transparent_38%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
      <div className="absolute inset-0 rounded-[28px] border border-transparent transition-colors duration-500 group-hover:border-white/24" />
      <div className="relative">
        <div
          className={`aspect-video overflow-hidden rounded-[22px] border border-white/10 bg-black/20 ${
            compact ? 'mb-4' : 'mb-6'
          }`}
        >
          <CloudinaryImage
            publicId={getEntryBannerPublicId(entry)}
            alt={entry.name}
            className="h-full w-full object-contain object-center transition-transform duration-700 group-hover:scale-[1.02]"
          />
        </div>

        <div className={`flex items-center justify-between gap-3 ${compact ? 'mb-3' : 'mb-4'}`}>
          <p className="text-xs tracking-[0.35em] text-white/45 uppercase">{entry.industry}</p>
          <span className="rounded-full border border-white/10 px-3 py-1 text-[10px] tracking-[0.3em] text-white/55 uppercase">
            {isExternal ? `${kindLabel} / ${strings.link}` : kindLabel}
          </span>
        </div>

        <h2 className={`font-(--font-display) tracking-[-0.04em] text-white ${compact ? 'text-[2rem]' : 'text-3xl'}`}>
          {entry.name}
        </h2>
        <p className="mt-3 text-sm leading-7 text-white/62">{entry.description}</p>

        <div className={`flex items-center justify-between gap-4 ${compact ? 'mt-7' : 'mt-8'}`}>
          <span className="text-sm text-white/48">{addressLabel}</span>
          <MagneticButton
            href={cardHref}
            className="text-xs shadow-[0_10px_22px_rgba(255,255,255,0.12)]"
          >
            {ctaLabel}
          </MagneticButton>
        </div>
      </div>
    </div>
  )
}

function MobileFeaturedCarousel({
  entries,
  rootDomain,
}: {
  entries: PortfolioEntry[]
  rootDomain: string
}) {
  const { strings } = useUiText()
  const [activeIndex, setActiveIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const safeIndex = entries.length === 0 ? 0 : activeIndex % entries.length

  useEffect(() => {
    if (entries.length <= 1 || paused) {
      return
    }

    const interval = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % entries.length)
    }, 3600)

    return () => {
      window.clearInterval(interval)
    }
  }, [entries.length, paused])

  if (entries.length === 0) {
    return (
      <div className="glass-panel rounded-[28px] p-6 text-sm text-white/60 md:hidden">
        {strings.noEntriesAvailable}
      </div>
    )
  }

  const activeEntry = entries[safeIndex]

  return (
    <div
      className="md:hidden"
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="flex gap-2">
          {entries.map((entry, index) => (
            <button
              key={entry.slug}
              type="button"
              onClick={() => setActiveIndex(index)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                index === safeIndex ? 'w-8 bg-white' : 'w-3 bg-white/24'
              }`}
              aria-label={`Show ${entry.name}`}
            />
          ))}
        </div>
        <span className="text-xs tracking-[0.25em] text-white/42 uppercase">
          {String(safeIndex + 1).padStart(2, '0')} / {String(entries.length).padStart(2, '0')}
        </span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeEntry.slug}
          initial={{ opacity: 0, y: 18, x: 12 }}
          animate={{ opacity: 1, y: 0, x: 0 }}
          exit={{ opacity: 0, y: -18, x: -12 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <EntryCard entry={activeEntry} rootDomain={rootDomain} compact />
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function NewsHighlightCard({
  article,
  compact = false,
}: {
  article: NewsArticleSummary
  compact?: boolean
}) {
  return (
    <Link
      to={`/news/${article.slug}`}
      className={`glass-panel group block overflow-hidden rounded-[28px] ${compact ? 'p-4' : 'p-5 sm:p-6'}`}
    >
      <div className={`overflow-hidden rounded-[22px] border border-white/10 ${compact ? 'mb-4' : 'mb-6'}`}>
        <CloudinaryImage
          publicId={article.cloudinary_public_id}
          alt={article.title}
          className={`${compact ? 'h-52' : 'h-56'} w-full object-cover transition-transform duration-700 group-hover:scale-[1.06]`}
        />
      </div>

      <div className="flex items-center justify-between gap-4">
        <span className="text-[10px] tracking-[0.35em] text-white/42 uppercase">
          {article.category}
        </span>
        <span className="text-xs text-white/48">{article.read_time}</span>
      </div>

      <h2 className={`mt-4 font-(--font-display) tracking-[-0.04em] text-white ${compact ? 'text-[2rem]' : 'text-3xl'}`}>
        {article.title}
      </h2>
      <p className="mt-4 text-sm leading-7 text-white/62">{article.excerpt}</p>
      <p className="mt-6 text-sm text-white/48">{article.published_at}</p>
    </Link>
  )
}

function MobileNewsSlider({ articles }: { articles: NewsArticleSummary[] }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const safeIndex = articles.length === 0 ? 0 : activeIndex % articles.length

  useEffect(() => {
    if (articles.length <= 1 || paused) {
      return
    }

    const interval = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % articles.length)
    }, 3800)

    return () => {
      window.clearInterval(interval)
    }
  }, [articles.length, paused])

  if (articles.length === 0) {
    return null
  }

  const activeArticle = articles[safeIndex]

  return (
    <div
      className="md:hidden"
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="flex gap-2">
          {articles.map((article, index) => (
            <button
              key={article.slug}
              type="button"
              onClick={() => setActiveIndex(index)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                index === safeIndex ? 'w-8 bg-white' : 'w-3 bg-white/24'
              }`}
              aria-label={`Show ${article.title}`}
            />
          ))}
        </div>
        <span className="text-xs tracking-[0.25em] text-white/42 uppercase">
          {String(safeIndex + 1).padStart(2, '0')} / {String(articles.length).padStart(2, '0')}
        </span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeArticle.slug}
          initial={{ opacity: 0, x: 14, y: 16 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          exit={{ opacity: 0, x: -14, y: -16 }}
          transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
        >
          <NewsHighlightCard article={activeArticle} compact />
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

export function MainHub({ company, entries, featuredNews, rootDomain }: MainHubProps) {
  const { strings } = useUiText()
  const sortedEntries = [...entries]
    .filter((entry) => entry.show_on_home !== false)
    .sort((left, right) => (left.display_order ?? 0) - (right.display_order ?? 0))
  const sortedNews = [...featuredNews].sort(
    (left, right) => (left.display_order ?? 0) - (right.display_order ?? 0),
  )
  const businesses = sortedEntries.filter((entry) => entry.kind === 'business')
  const partners = sortedEntries.filter((entry) => entry.kind === 'partner')

  return (
    <main className="relative overflow-hidden">
      <section className="mx-auto flex min-h-screen max-w-7xl flex-col px-6 py-24 sm:px-10 lg:px-12">
        <Reveal className="glass-panel relative rounded-[32px] px-6 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-14">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <h1 className="max-w-4xl font-(--font-display) text-5xl leading-none tracking-[-0.06em] text-white sm:text-7xl">
                {company.headline}
              </h1>
            </div>

            <div className="max-w-md space-y-5">
              <p className="text-sm leading-7 text-white/68 sm:text-base">
                {company.description}
              </p>
              <div className="flex flex-wrap gap-3">
                <MagneticButton href="#business-units">{strings.exploreNetwork}</MagneticButton>
                <Link
                  to="/about"
                  className="inline-flex items-center rounded-full border border-white/12 bg-white/4 px-5 py-3 text-xs tracking-[0.28em] text-white/72 uppercase transition-colors hover:bg-white/8"
                >
                  {strings.aboutGroup}
                </Link>
              </div>
            </div>
          </div>
        </Reveal>

        <section className="mt-10">
          <Reveal className="mb-6">
            <p className="text-xs tracking-[0.35em] text-white/45 uppercase">{strings.latestNews}</p>
          </Reveal>
          <MobileNewsSlider articles={sortedNews} />
          <div className="hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-3">
            {sortedNews.map((article, index) => (
              <Reveal key={article.slug} delay={0.08 + index * 0.06}>
                <NewsHighlightCard article={article} />
              </Reveal>
            ))}
          </div>
          <Link to="/news" className="mt-6 inline-block text-sm text-white/70 underline">
            {strings.readAllNews}
          </Link>
        </section>

        <Reveal>
          <PartnerLogoCloud partners={partners} />
        </Reveal>

        <section id="business-units" className="mt-10">
          <Reveal className="mb-6">
            <p className="text-xs tracking-[0.35em] text-white/45 uppercase">{strings.businessUnits}</p>
          </Reveal>
          <MobileFeaturedCarousel entries={businesses} rootDomain={rootDomain} />
          <div className="hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-3">
            {businesses.map((entry, index) => (
              <Reveal key={entry.slug} delay={0.1 + index * 0.08}>
                <EntryCard entry={entry} rootDomain={rootDomain} />
              </Reveal>
            ))}
          </div>
        </section>

        <section className="mt-10 pb-16">
          <Reveal className="mb-6">
            <p className="text-xs tracking-[0.35em] text-white/45 uppercase">{strings.partners}</p>
          </Reveal>
          <MobileFeaturedCarousel entries={partners} rootDomain={rootDomain} />
          <div className="hidden gap-4 md:grid md:grid-cols-2">
            {partners.map((entry, index) => (
              <Reveal key={entry.slug} delay={0.1 + index * 0.08}>
                <EntryCard entry={entry} rootDomain={rootDomain} />
              </Reveal>
            ))}
          </div>
        </section>

        <PartnershipTiers />
      </section>
    </main>
  )
}
