import { Link } from 'react-router-dom'
import { mockPartnershipTiers } from '../data/partnership'
import { Reveal } from './Reveal'
import type { PartnershipTier } from '../types/partnership'

function TierCard({ tier }: { tier: PartnershipTier }) {
  return (
    <div className="glass-panel group relative flex h-full flex-col overflow-hidden rounded-[32px] p-8 transition-transform duration-500 hover:-translate-y-2">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.1),transparent_40%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
      <div className="absolute inset-0 rounded-[32px] border border-transparent transition-colors duration-500 group-hover:border-white/20" />
      
      <div className="relative flex flex-1 flex-col">
        <div className="mb-6 inline-flex w-fit items-center rounded-full border border-white/10 bg-white/5 px-4 py-1.5">
          <span className="text-[10px] font-semibold tracking-[0.25em] text-white/80 uppercase">
            {tier.level}
          </span>
        </div>

        <h3 className="mb-4 font-(--font-display) text-2xl tracking-tight text-white sm:text-3xl">
          {tier.title}
        </h3>
        <p className="mb-8 text-sm leading-relaxed text-white/60">
          {tier.description}
        </p>

        <div className="mb-8 space-y-6 flex-1">
          <div>
            <h4 className="mb-3 text-xs font-semibold tracking-wider text-white/40 uppercase">
              Syarat Utama
            </h4>
            <ul className="space-y-3">
              {tier.requirements.map((req, i) => (
                <li key={i} className="flex items-start text-sm text-white/70">
                  <span className="mr-3 mt-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-white/10 text-[10px] text-white/60">
                    -
                  </span>
                  <span className="leading-snug">{req}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="mb-3 text-xs font-semibold tracking-wider text-white/40 uppercase">
              Benefit
            </h4>
            <ul className="space-y-3">
              {tier.benefits.map((benefit, i) => (
                <li key={i} className="flex items-start text-sm text-white/70">
                  <span className="mr-3 mt-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-green-500/20 text-[10px] text-green-400">
                    ✓
                  </span>
                  <span className="leading-snug">{benefit}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-auto pt-6 border-t border-white/10">
          <Link
            to={`/apply-partnership?tier=${tier.level.toLowerCase()}`}
            className="group/btn relative flex w-full items-center justify-between rounded-full bg-white px-6 py-4 transition-all duration-300 hover:bg-white/90"
          >
            <span className="text-sm font-semibold tracking-wide text-black">
              {tier.cta_label}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/5 transition-transform duration-300 group-hover/btn:translate-x-1">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="black"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </span>
          </Link>
        </div>
      </div>
    </div>
  )
}

export function PartnershipTiers() {
  return (
    <section id="partnership-program" className="mt-16 pb-16">
      <Reveal className="mb-8 md:mb-12">
        <div className="flex flex-col items-start gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="mb-4 text-xs tracking-[0.35em] text-white/45 uppercase">
              Partnership Program
            </p>
            <h2 className="font-(--font-display) text-4xl tracking-tight text-white sm:text-5xl">
              Bangun Teknologi Bersama Rinz Group
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-white/60 md:text-base">
              Kami membuka peluang kolaborasi bagi bisnis yang ingin bertransformasi digital atau menskalakan sistem operasinya. Pilih level kemitraan yang paling sesuai dengan fase bisnis Anda saat ini.
            </p>
          </div>
        </div>
      </Reveal>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {mockPartnershipTiers.map((tier, index) => (
          <Reveal key={tier.id} delay={0.1 + index * 0.1}>
            <TierCard tier={tier} />
          </Reveal>
        ))}
      </div>
    </section>
  )
}
