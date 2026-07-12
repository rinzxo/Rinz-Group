import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { CloudinaryImage } from '../components/CloudinaryImage'
import { Reveal } from '../components/Reveal'
import { useUiText } from '../i18n/useUiText'
import type { CompanyProfile, PersonProfile, PortfolioEntry } from '../types/portfolio'

type AboutPageProps = {
  company: CompanyProfile
  people: PersonProfile[]
  entries?: PortfolioEntry[]
}

export function AboutPage({ company, people, entries }: AboutPageProps) {
  const { strings } = useUiText()

  const businessUnitsCount = entries?.filter((e) => e.kind === 'business').length || 0
  const partnersCount = entries?.filter((e) => e.kind === 'partner').length || 0
  const activeSectorsCount = new Set(entries?.map((e) => e.industry)).size || 0

  const liveStats = [
    { label: 'Business Units', value: String(businessUnitsCount).padStart(2, '0') },
    { label: 'Strategic Partners', value: String(partnersCount).padStart(2, '0') },
    { label: 'Active Sectors', value: String(activeSectorsCount).padStart(2, '0') },
  ]

  const statsToDisplay = entries ? liveStats : company.stats

  return (
    <main className="mx-auto flex flex-col items-center overflow-hidden pb-24">
      
      {/* 1. HERO SECTION (Bold Typography & Story) */}
      <section className="relative w-full max-w-7xl px-6 pt-32 pb-16 sm:px-10 lg:px-12 lg:pt-40">
        <div className="absolute top-0 right-0 -z-10 h-full w-[80%] bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.03)_0%,transparent_70%)]" />
        
        <Reveal>
          <p className="text-xs tracking-[0.45em] text-[#d0b06f] uppercase mb-6">{company.label}</p>
        </Reveal>
        
        <Reveal delay={0.1}>
          <h1 className="max-w-5xl font-(--font-display) text-5xl leading-[1.1] tracking-[-0.04em] text-white sm:text-7xl lg:text-[5.5rem]">
            {company.headline || `${strings.about} ${company.name}`}
          </h1>
        </Reveal>

        <Reveal delay={0.2} className="mt-12 sm:mt-20 border-l-2 border-[#d0b06f]/40 pl-6 sm:pl-10">
          <p className="max-w-3xl text-lg sm:text-2xl leading-relaxed text-white/80 font-light">
            {company.story}
          </p>
        </Reveal>
      </section>

      {/* 2. VISION & MISSION */}
      <section className="w-full max-w-7xl px-6 py-12 sm:px-10 lg:px-12">
        <div className="grid gap-6 md:grid-cols-2">
          <Reveal className="glass-panel rounded-[32px] p-8 sm:p-10 border border-white/5 bg-white/2 transition-colors hover:bg-white/4">
            <h3 className="text-xs tracking-[0.35em] text-[#d0b06f] uppercase mb-4">{strings.mission}</h3>
            <p className="text-base leading-8 text-white/80">{company.mission}</p>
          </Reveal>
          <Reveal delay={0.1} className="glass-panel rounded-[32px] p-8 sm:p-10 border border-white/5 bg-white/2 transition-colors hover:bg-white/4">
            <h3 className="text-xs tracking-[0.35em] text-[#d0b06f] uppercase mb-4">{strings.vision}</h3>
            <p className="text-base leading-8 text-white/80">{company.vision}</p>
          </Reveal>
        </div>
      </section>

      {/* 3. OPERATING PILLARS (Bento Grid) */}
      <section className="w-full max-w-7xl px-6 py-12 sm:px-10 lg:px-12">
        <Reveal>
          <div className="mb-10 text-center md:text-left">
            <h2 className="text-xs tracking-[0.4em] text-white/50 uppercase">{strings.operatingPillars}</h2>
            <div className="mt-4 mx-auto md:mx-0 h-px w-12 bg-[#d0b06f]/40" />
          </div>
        </Reveal>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {company.pillars.map((pillar, index) => (
            <Reveal key={pillar} delay={0.1 * index} className="group relative overflow-hidden rounded-[32px] border border-white/10 bg-[#111315] p-8 transition-transform duration-500 hover:-translate-y-2">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(208,176,111,0.08),transparent_60%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#d0b06f] font-mono">
                {String(index + 1).padStart(2, '0')}
              </div>
              <p className="relative text-base leading-7 text-white/80">{pillar}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 4. GROUP SNAPSHOT (Stats) */}
      <section className="w-full max-w-7xl px-6 py-12 sm:px-10 lg:px-12">
        <Reveal className="rounded-[40px] border border-white/5 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.03)_0%,transparent_100%)] p-8 sm:p-12 lg:p-16">
          <p className="text-center text-xs tracking-[0.35em] text-white/40 uppercase mb-10">{strings.groupSnapshot}</p>
          <div className="grid gap-8 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
            {statsToDisplay.map((stat, index) => (
              <div key={stat.label} className="flex flex-col items-center text-center pt-8 sm:pt-0">
                <motion.p 
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.1 * index, duration: 0.8 }}
                  className="font-(--font-display) text-5xl sm:text-6xl text-[#ead9b1] drop-shadow-lg"
                >
                  {stat.value}
                </motion.p>
                <motion.p 
                  initial={{ opacity: 0 }}
                  whileInView={{ opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.2 + (0.1 * index), duration: 0.8 }}
                  className="mt-4 text-xs tracking-[0.25em] text-white/50 uppercase"
                >
                  {stat.label}
                </motion.p>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      {/* 5. LEADERSHIP / CORE TEAM */}
      {people && people.length > 0 && (
        <section className="w-full max-w-7xl px-6 py-16 sm:px-10 lg:px-12">
          <Reveal>
            <div className="mb-12 flex flex-col items-center text-center">
              <h2 className="font-(--font-display) text-4xl text-white tracking-[-0.04em] sm:text-5xl">
                Core Leadership
              </h2>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/60">
                The people driving strategy, operations, and growth across the RinzGroup ecosystem.
              </p>
            </div>
          </Reveal>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {people.map((person, index) => (
              <Reveal key={person.slug} delay={0.1 * index} className="group flex flex-col">
                <div className="relative aspect-3/4 w-full overflow-hidden rounded-[32px] border border-white/10 bg-[#0d0f11] mb-6">
                  <CloudinaryImage
                    publicId={person.cloudinary_public_id}
                    alt={person.name}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03] grayscale group-hover:grayscale-0 opacity-80 group-hover:opacity-100"
                  />
                  <div className="absolute inset-0 bg-linear-to-t from-[#0a0c0e] via-transparent to-transparent opacity-80" />
                </div>
                <div className="px-2">
                  <p className="text-[10px] tracking-[0.25em] text-[#d0b06f] uppercase mb-2">{person.role}</p>
                  <h3 className="font-(--font-display) text-2xl text-white mb-3">{person.name}</h3>
                  <p className="text-sm leading-6 text-white/60 mb-4">{person.bio}</p>
                  <Link 
                    to={`/people`} 
                    className="text-xs uppercase tracking-widest text-white/40 hover:text-white underline underline-offset-4 transition-colors"
                  >
                    View Full Profile
                  </Link>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

    </main>
  )
}
