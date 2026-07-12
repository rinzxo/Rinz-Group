import { Reveal } from './Reveal'
import { CloudinaryImage } from './CloudinaryImage'
import type { PortfolioEntry } from '../types/portfolio'

export function PartnerLogoCloud({ partners }: { partners: PortfolioEntry[] }) {
  if (partners.length === 0) return null

  // Removed placeholders as per user request to only show real data

  return (
    <section className="mt-16 w-full overflow-hidden border-y border-white/5 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.03)_0%,transparent_100%)] py-16 md:py-24">
      <div className="mx-auto flex flex-col items-center gap-10 px-6 max-w-7xl">
        <Reveal>
          <p className="text-center text-xs uppercase tracking-[0.35em] text-white/40">
            Telah Dipercaya oleh Partner & Klien Strategis
          </p>
        </Reveal>

        <div className="flex flex-wrap items-center justify-center gap-10 opacity-70 transition-opacity duration-500 hover:opacity-100 sm:gap-14 md:gap-20">
          {partners.map((partner, index) => (
            <Reveal key={partner.slug} delay={0.1 + index * 0.1}>
              <div className="flex items-center justify-center grayscale transition-all duration-300 hover:grayscale-0 hover:scale-105">
                {partner.logo_image_public_id ? (
                  <CloudinaryImage
                    publicId={partner.logo_image_public_id}
                    alt={partner.name}
                    className="h-12 md:h-16 w-auto object-contain"
                  />
                ) : (
                  <span className="font-(--font-display) text-2xl md:text-3xl tracking-[-0.04em] text-white">
                    {partner.name}
                  </span>
                )}
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
