import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { CloudinaryImage } from '../components/CloudinaryImage'
import { Reveal } from '../components/Reveal'
import { useUiText } from '../i18n/useUiText'
import { getPeopleData } from '../services/site'
import type { PersonProfile } from '../types/portfolio'

const SOCIAL_LABELS: Record<string, string> = {
  tiktok: 'TikTok',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
}

function normalizeSocialUrl(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith('//')) return `https:${trimmed}`
  return `https://${trimmed}`
}

export function PeoplePage() {
  const [people, setPeople] = useState<PersonProfile[]>([])
  const [activeSlug, setActiveSlug] = useState<string | null>(null)
  const { locale, strings } = useUiText()

  useEffect(() => {
    let active = true

    setPeople([])
    setActiveSlug(null)
    void getPeopleData(locale).then((items) => {
      if (!active) {
        return
      }

      setPeople(items)
      setActiveSlug(items[0]?.slug ?? null)
    })

    return () => {
      active = false
    }
  }, [locale])

  return (
    <main className="mx-auto max-w-7xl px-6 py-24 sm:px-10 lg:px-12">
      <Reveal className="glass-panel rounded-[34px] px-6 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-14">
        <p className="text-xs tracking-[0.45em] text-white/45 uppercase">{strings.people}</p>
        <h1 className="mt-5 max-w-4xl font-[var(--font-display)] text-5xl leading-none tracking-[-0.06em] text-white sm:text-7xl">
          {strings.peoplePageTitle}
        </h1>
        <p className="mt-6 max-w-3xl text-base leading-8 text-white/68">
          {strings.peoplePageSubtitle}
        </p>
      </Reveal>

      <section className="mt-10 grid gap-4 lg:grid-cols-2">
        {people.map((person, index) => {
          const isActive = activeSlug === person.slug

          return (
            <Reveal key={person.slug} delay={0.08 + index * 0.06}>
              <button
                type="button"
                onClick={() => setActiveSlug(isActive ? null : person.slug)}
                className={`glass-panel w-full overflow-hidden rounded-[28px] text-left transition-colors ${
                  isActive ? 'bg-white/10' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4 md:px-6">
                  <p className="text-[10px] tracking-[0.35em] text-white/40 uppercase">{person.role}</p>
                  <div className="flex h-12 w-[88px] items-center justify-end">
                    {person.organization_logo_public_id ? (
                      <CloudinaryImage
                        publicId={person.organization_logo_public_id}
                        alt={`${person.name} logo`}
                        className="h-12 w-auto object-contain"
                        width={320}
                      />
                    ) : null}
                  </div>
                </div>
                <div className="grid grid-cols-[110px_1fr] items-stretch md:grid-cols-[140px_1fr]">
                  <div className="border-r border-white/10">
                    <CloudinaryImage
                      publicId={person.cloudinary_public_id}
                      alt={person.name}
                      className="h-full min-h-[120px] w-full object-cover md:min-h-[150px]"
                    />
                  </div>
                  <div className="flex flex-col justify-center p-5 md:p-6">
                    <h2 className="mt-3 font-[var(--font-display)] text-2xl text-white md:text-[2rem]">
                      {person.name}
                    </h2>
                    <p className="mt-3 text-sm leading-7 text-white/62">{person.focus}</p>
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {isActive ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden border-t border-white/10"
                    >
                      <div className="space-y-4 p-5">
                        <div>
                          <p className="text-[10px] tracking-[0.35em] text-white/40 uppercase">
                            {strings.bio}
                          </p>
                          <p className="mt-3 text-sm leading-7 text-white/68">{person.bio}</p>
                        </div>
                        <div>
                          <p className="text-[10px] tracking-[0.35em] text-white/40 uppercase">
                            {strings.contribution}
                          </p>
                          <p className="mt-3 text-sm leading-7 text-white/68">
                            {person.contribution}
                          </p>
                        </div>
                        {Object.entries(person.social_links ?? {}).some(([, href]) => typeof href === 'string' && href.trim()) ? (
                          <div>
                            <p className="text-[10px] tracking-[0.35em] text-white/40 uppercase">{strings.socialLinks}</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {Object.entries(person.social_links ?? {})
                                .filter(([, href]) => typeof href === 'string' && href.trim())
                                .map(([platform, href]) => {
                                  const url = normalizeSocialUrl(href)
                                  const label = SOCIAL_LABELS[platform] ?? platform

                                  return (
                                    <a
                                      key={platform}
                                      href={url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="rounded-full border border-white/10 bg-white/6 px-3 py-2 text-[10px] tracking-[0.22em] text-white/72 uppercase transition-colors hover:bg-white/12 hover:text-white"
                                    >
                                      {label}
                                    </a>
                                  )
                                })}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </button>
            </Reveal>
          )
        })}
      </section>
    </main>
  )
}
