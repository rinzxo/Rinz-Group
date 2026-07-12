import { AnimatePresence, motion } from 'framer-motion'
import type { FormEvent, ReactNode } from 'react'
import { useState } from 'react'
import { CloudinaryImage } from './CloudinaryImage'
import { MagneticButton } from './MagneticButton'
import { useUiText } from '../i18n/useUiText'
import { submitLead } from '../services/site'
import type {
  LayoutBlock,
  PortfolioEntry,
  SiteStyleProps,
  SubsidiaryPage,
} from '../types/portfolio'

type SectionRendererProps = {
  block: LayoutBlock
  entry: PortfolioEntry
  page: SubsidiaryPage
  themeMode: 'dark' | 'light'
}

function stylePropsToInlineStyle(styleProps?: SiteStyleProps) {
  return {
    backgroundColor: styleProps?.backgroundColor || undefined,
    color: styleProps?.color || undefined,
    padding: styleProps?.padding || undefined,
    paddingTop: styleProps?.paddingTop || undefined,
    paddingBottom: styleProps?.paddingBottom || undefined,
    borderRadius: styleProps?.borderRadius || undefined,
    gap: styleProps?.gap || undefined,
    minHeight: styleProps?.minHeight || undefined,
  }
}

function useThemeClass(themeMode: 'dark' | 'light') {
  return themeMode === 'light'
    ? {
        panel: 'border-black/10 bg-black/[0.04]',
        text: 'text-black',
        muted: 'text-black/66',
        subtle: 'text-black/45',
      }
    : {
        panel: 'border-white/10 bg-white/4',
        text: 'text-white',
        muted: 'text-white/68',
        subtle: 'text-white/45',
      }
}

function SectionShell({
  block,
  themeMode,
  children,
}: {
  block: LayoutBlock
  themeMode: 'dark' | 'light'
  children: ReactNode
}) {
  const theme = useThemeClass(themeMode)
  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      style={stylePropsToInlineStyle(block.style_props)}
      className={`relative overflow-hidden rounded-[var(--site-radius)] ${theme.text}`}
    >
      {block.custom_css ? <style>{block.custom_css}</style> : null}
      {children}
    </motion.section>
  )
}

function SectionHeader({
  eyebrow,
  title,
  themeMode,
}: {
  eyebrow?: string
  title?: string
  themeMode: 'dark' | 'light'
}) {
  const theme = useThemeClass(themeMode)
  if (!eyebrow && !title) return null
  return (
    <>
      {eyebrow ? <p className={`text-xs tracking-[0.35em] uppercase ${theme.subtle}`}>{eyebrow}</p> : null}
      {title ? (
        <h2 className={`mt-4 font-[var(--font-heading)] text-4xl tracking-[-0.05em] sm:text-5xl ${theme.text}`}>
          {title}
        </h2>
      ) : null}
    </>
  )
}

function HeroSection({ block, themeMode }: { block: Extract<LayoutBlock, { type: 'Hero' }>; themeMode: 'dark' | 'light' }) {
  const theme = useThemeClass(themeMode)
  const isVideo = block.variant === 'video' && block.content.video_public_id
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ?? 'demo'
  const videoSrc = isVideo ? `https://res.cloudinary.com/${cloudName}/video/upload/q_auto,f_auto/${block.content.video_public_id}` : ''
  const content = (
    <div className="relative z-10 grid gap-8 px-6 py-10 sm:px-8 lg:px-10 lg:py-12">
      <div className="max-w-3xl">
        <SectionHeader eyebrow={block.content.eyebrow} title={block.content.title} themeMode={themeMode} />
        {block.content.description ? <p className={`mt-5 max-w-2xl text-base leading-8 sm:text-lg ${theme.muted}`}>{block.content.description}</p> : null}
        <div className="mt-8 flex flex-wrap gap-3">
          {block.content.primary_cta_label && block.content.primary_cta_url ? <MagneticButton href={block.content.primary_cta_url}>{block.content.primary_cta_label}</MagneticButton> : null}
          {block.content.secondary_cta_label && block.content.secondary_cta_url ? <MagneticButton href={block.content.secondary_cta_url} variant="ghost">{block.content.secondary_cta_label}</MagneticButton> : null}
        </div>
      </div>
    </div>
  )

  if (block.variant === 'fullscreen' || block.variant === 'video') {
    return (
      <SectionShell block={block} themeMode={themeMode}>
        <div className="glass-panel relative min-h-[78vh] overflow-hidden">
          {isVideo ? (
            <video className="absolute inset-0 h-full w-full object-cover opacity-55" src={videoSrc} autoPlay muted loop playsInline />
          ) : block.content.image_public_id ? (
            <CloudinaryImage publicId={block.content.image_public_id} alt={block.content.title} className="absolute inset-0 h-full w-full object-cover opacity-55" width={1800} />
          ) : null}
          <div className={`absolute inset-0 ${themeMode === 'light' ? 'bg-white/35' : 'bg-black/45'}`} />
          <div className="flex min-h-[78vh] items-end">{content}</div>
        </div>
      </SectionShell>
    )
  }

  return (
    <SectionShell block={block} themeMode={themeMode}>
      <div className="glass-panel overflow-hidden">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr]">
          <div>{content}</div>
          <div className="min-h-[320px] border-t border-white/10 lg:border-t-0 lg:border-l">
            {block.content.image_public_id ? (
              <CloudinaryImage publicId={block.content.image_public_id} alt={block.content.title} className="h-full min-h-[320px] w-full object-cover" width={1200} />
            ) : (
              <div className="h-full min-h-[320px] bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.18),transparent_42%)]" />
            )}
          </div>
        </div>
      </div>
    </SectionShell>
  )
}

function BentoGridSection({ block, themeMode }: { block: Extract<LayoutBlock, { type: 'BentoGrid' }>; themeMode: 'dark' | 'light' }) {
  const theme = useThemeClass(themeMode)
  const spanMap: Record<string, string> = {
    '1x1': 'md:col-span-1 md:row-span-1',
    '2x1': 'md:col-span-2 md:row-span-1',
    '1x2': 'md:col-span-1 md:row-span-2',
    '2x2': 'md:col-span-2 md:row-span-2',
  }
  return (
    <SectionShell block={block} themeMode={themeMode}>
      <div className="glass-panel p-6 sm:p-8 lg:p-10">
        <SectionHeader eyebrow={block.content.eyebrow} title={block.content.title} themeMode={themeMode} />
        <div className="mt-8 grid auto-rows-[minmax(180px,_1fr)] gap-4 md:grid-cols-3">
          {block.content.items.slice(0, 6).map((item) => (
            <motion.div key={`${item.title}-${item.description}`} whileHover={{ y: -4, scale: 1.01 }} className={`relative overflow-hidden rounded-[24px] border p-5 ${theme.panel} ${spanMap[item.span ?? '1x1']}`}>
              {item.cloudinary_public_id ? <CloudinaryImage publicId={item.cloudinary_public_id} alt={item.title} className="absolute inset-0 h-full w-full object-cover opacity-25" width={900} /> : null}
              <div className="relative z-10">
                {item.metric ? <p className={`text-[10px] tracking-[0.35em] uppercase ${theme.subtle}`}>{item.metric}</p> : null}
                <h3 className={`mt-3 font-[var(--font-heading)] text-2xl tracking-[-0.04em] ${theme.text}`}>{item.title}</h3>
                <p className={`mt-3 text-sm leading-7 ${theme.muted}`}>{item.description}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </SectionShell>
  )
}

function ServiceListSection({ block, themeMode }: { block: Extract<LayoutBlock, { type: 'ServiceList' }>; themeMode: 'dark' | 'light' }) {
  const theme = useThemeClass(themeMode)
  return (
    <SectionShell block={block} themeMode={themeMode}>
      <div className="glass-panel p-6 sm:p-8 lg:p-10">
        <SectionHeader eyebrow={block.content.eyebrow} title={block.content.title} themeMode={themeMode} />
        <div className={`mt-8 ${block.variant === 'list' ? 'space-y-4' : 'grid gap-4 md:grid-cols-3'}`}>
          {block.content.services.map((service) => (
            <motion.div key={service.name} whileHover={{ y: -4 }} className={`rounded-[24px] border p-5 ${theme.panel}`}>
              <h3 className={`font-[var(--font-heading)] text-2xl tracking-[-0.04em] ${theme.text}`}>{service.name}</h3>
              <p className={`mt-3 text-sm leading-7 ${theme.muted}`}>{service.description}</p>
              {service.detail ? <p className={`mt-3 text-xs leading-6 ${theme.subtle}`}>{service.detail}</p> : null}
            </motion.div>
          ))}
        </div>
      </div>
    </SectionShell>
  )
}

function RichTextSection({ block, themeMode }: { block: Extract<LayoutBlock, { type: 'RichText' }>; themeMode: 'dark' | 'light' }) {
  return (
    <SectionShell block={block} themeMode={themeMode}>
      <div className="glass-panel p-6 sm:p-8 lg:p-10">
        <SectionHeader eyebrow={block.content.eyebrow} title={block.content.title} themeMode={themeMode} />
        <div className={`prose mt-6 max-w-none ${themeMode === 'light' ? 'prose-neutral' : 'prose-invert'}`} dangerouslySetInnerHTML={{ __html: block.content.body_html }} />
      </div>
    </SectionShell>
  )
}

function StatsStripSection({ block, themeMode }: { block: Extract<LayoutBlock, { type: 'StatsStrip' }>; themeMode: 'dark' | 'light' }) {
  const theme = useThemeClass(themeMode)
  return (
    <SectionShell block={block} themeMode={themeMode}>
      <div className="glass-panel p-6 sm:p-8">
        <SectionHeader eyebrow={block.content.eyebrow} themeMode={themeMode} />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {block.content.stats.map((stat) => (
            <div key={`${stat.label}-${stat.value}`} className={`rounded-[22px] border p-5 ${theme.panel}`}>
              <p className={`text-[10px] tracking-[0.3em] uppercase ${theme.subtle}`}>{stat.label}</p>
              <p className={`mt-3 font-[var(--font-heading)] text-4xl ${theme.text}`}>{stat.value}</p>
            </div>
          ))}
        </div>
      </div>
    </SectionShell>
  )
}

function TestimonialCardsSection({ block, themeMode }: { block: Extract<LayoutBlock, { type: 'TestimonialCards' }>; themeMode: 'dark' | 'light' }) {
  const theme = useThemeClass(themeMode)
  return (
    <SectionShell block={block} themeMode={themeMode}>
      <div className="glass-panel p-6 sm:p-8 lg:p-10">
        <SectionHeader eyebrow={block.content.eyebrow} title={block.content.title} themeMode={themeMode} />
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {block.content.testimonials.map((item) => (
            <div key={`${item.author}-${item.quote}`} className={`rounded-[24px] border p-5 ${theme.panel}`}>
              <p className={`text-base leading-8 ${theme.muted}`}>"{item.quote}"</p>
              <p className={`mt-5 font-[var(--font-heading)] text-xl ${theme.text}`}>{item.author}</p>
              {item.role ? <p className={`mt-1 text-xs uppercase tracking-[0.2em] ${theme.subtle}`}>{item.role}</p> : null}
            </div>
          ))}
        </div>
      </div>
    </SectionShell>
  )
}

function LogoCloudSection({ block, themeMode }: { block: Extract<LayoutBlock, { type: 'LogoCloud' }>; themeMode: 'dark' | 'light' }) {
  const theme = useThemeClass(themeMode)
  return (
    <SectionShell block={block} themeMode={themeMode}>
      <div className="glass-panel p-6 sm:p-8 lg:p-10">
        <SectionHeader eyebrow={block.content.eyebrow} title={block.content.title} themeMode={themeMode} />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {block.content.logos.map((logo) => (
            <div key={logo.name} className={`flex min-h-28 items-center justify-center rounded-[22px] border p-5 ${theme.panel}`}>
              {logo.public_id ? <CloudinaryImage publicId={logo.public_id} alt={logo.name} className="h-10 w-auto object-contain" width={320} /> : <span className={`text-sm tracking-[0.25em] uppercase ${theme.subtle}`}>{logo.name}</span>}
            </div>
          ))}
        </div>
      </div>
    </SectionShell>
  )
}

function SplitContentSection({ block, themeMode }: { block: Extract<LayoutBlock, { type: 'SplitContent' }>; themeMode: 'dark' | 'light' }) {
  const theme = useThemeClass(themeMode)
  const reverse = block.content.reverse === true
  return (
    <SectionShell block={block} themeMode={themeMode}>
      <div className="glass-panel overflow-hidden">
        <div className={`grid lg:grid-cols-2 ${reverse ? 'lg:[&>*:first-child]:order-2' : ''}`}>
          <div className="p-6 sm:p-8 lg:p-10">
            <SectionHeader eyebrow={block.content.eyebrow} title={block.content.title} themeMode={themeMode} />
            {block.content.body ? <p className={`mt-6 text-sm leading-8 ${theme.muted}`}>{block.content.body}</p> : null}
          </div>
          <div className="min-h-[320px] border-t border-white/10 lg:border-t-0 lg:border-l">
            {block.content.image_public_id ? (
              <CloudinaryImage publicId={block.content.image_public_id} alt={block.content.title ?? 'Split content image'} className="h-full min-h-[320px] w-full object-cover" width={1200} />
            ) : (
              <div className={`h-full min-h-[320px] ${theme.panel}`} />
            )}
          </div>
        </div>
      </div>
    </SectionShell>
  )
}

function PortfolioGallerySection({ block, entry, themeMode }: { block: Extract<LayoutBlock, { type: 'PortfolioGallery' }>; entry: PortfolioEntry; themeMode: 'dark' | 'light' }) {
  const theme = useThemeClass(themeMode)
  const imageIds = block.content.image_ids?.length ? block.content.image_ids : ['hero', 'detail-1', 'detail-2', 'detail-3'].map((item) => `${block.content.cloudinary_folder_path || entry.cloudinary_folder_path}/${item}`)
  return (
    <SectionShell block={block} themeMode={themeMode}>
      <div className="glass-panel p-6 sm:p-8 lg:p-10">
        <SectionHeader eyebrow={block.content.eyebrow} title={block.content.title} themeMode={themeMode} />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {imageIds.map((imageId, index) => (
            <motion.div key={imageId} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ delay: index * 0.05, duration: 0.5 }} className={`overflow-hidden rounded-[24px] border ${theme.panel}`}>
              <CloudinaryImage publicId={imageId} alt={`${entry.name} gallery ${index + 1}`} className="h-64 w-full object-cover transition-transform duration-700 hover:scale-[1.04]" width={900} />
            </motion.div>
          ))}
        </div>
      </div>
    </SectionShell>
  )
}

function FAQSection({ block, themeMode }: { block: Extract<LayoutBlock, { type: 'FAQ' }>; themeMode: 'dark' | 'light' }) {
  const theme = useThemeClass(themeMode)
  return (
    <SectionShell block={block} themeMode={themeMode}>
      <div className="glass-panel p-6 sm:p-8 lg:p-10">
        <SectionHeader eyebrow={block.content.eyebrow} title={block.content.title} themeMode={themeMode} />
        <div className="mt-8 space-y-3">
          {block.content.items.map((item) => (
            <details key={item.question} className={`rounded-[22px] border p-5 ${theme.panel}`}>
              <summary className={`cursor-pointer font-[var(--font-heading)] text-xl ${theme.text}`}>{item.question}</summary>
              <p className={`mt-4 text-sm leading-8 ${theme.muted}`}>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </SectionShell>
  )
}

function CTASection({ block, themeMode }: { block: Extract<LayoutBlock, { type: 'CTASection' }>; themeMode: 'dark' | 'light' }) {
  const theme = useThemeClass(themeMode)
  return (
    <SectionShell block={block} themeMode={themeMode}>
      <div className="glass-panel p-8 sm:p-10 lg:p-12 text-center">
        <SectionHeader eyebrow={block.content.eyebrow} title={block.content.title} themeMode={themeMode} />
        {block.content.description ? <p className={`mx-auto mt-5 max-w-2xl text-sm leading-8 ${theme.muted}`}>{block.content.description}</p> : null}
        {block.content.cta_label && block.content.cta_url ? <div className="mt-8 flex justify-center"><MagneticButton href={block.content.cta_url}>{block.content.cta_label}</MagneticButton></div> : null}
      </div>
    </SectionShell>
  )
}

function InteractiveContactSection({ block, entry, page, themeMode }: { block: Extract<LayoutBlock, { type: 'InteractiveContact' }>; entry: PortfolioEntry; page: SubsidiaryPage; themeMode: 'dark' | 'light' }) {
  const theme = useThemeClass(themeMode)
  const { strings } = useUiText()
  const [form, setForm] = useState({ name: '', email: '', company: '', message: '' })
  const [status, setStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setStatus('saving')
    setErrorMessage('')
    try {
      await submitLead({ slug: entry.slug, name: form.name, email: form.email, company: form.company, message: `${page.slug || 'home'}:: ${form.message}` })
      setStatus('success')
      setForm({ name: '', email: '', company: '', message: '' })
    } catch (error) {
      setStatus('error')
      setErrorMessage(error instanceof Error ? error.message : strings.messageFailed)
    }
  }

  return (
    <SectionShell block={block} themeMode={themeMode}>
      <div className="glass-panel p-6 sm:p-8 lg:p-10">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <SectionHeader eyebrow={block.content.eyebrow} title={block.content.title} themeMode={themeMode} />
            {block.content.description ? <p className={`mt-5 max-w-xl text-sm leading-8 ${theme.muted}`}>{block.content.description}</p> : null}
          </div>
          <form onSubmit={submit} className="grid gap-4">
            {[
              { key: 'name', label: strings.name, type: 'text' },
              { key: 'email', label: strings.email, type: 'email' },
              { key: 'company', label: strings.companyLabel, type: 'text' },
            ].map((field) => (
              <label key={field.key} className="block">
                <span className={`text-[10px] tracking-[0.3em] uppercase ${theme.subtle}`}>{field.label}</span>
                <input
                  type={field.type}
                  value={form[field.key as keyof typeof form]}
                  onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value }))}
                  className={`mt-2 w-full rounded-[20px] border px-4 py-3 text-sm outline-none transition-colors ${theme.panel} ${theme.text} ${themeMode === 'light' ? 'focus:border-black/30 placeholder:text-black/30' : 'focus:border-white/30 placeholder:text-white/28'}`}
                />
              </label>
            ))}
            <label className="block">
              <span className={`text-[10px] tracking-[0.3em] uppercase ${theme.subtle}`}>{strings.message}</span>
              <textarea
                value={form.message}
                onChange={(event) => setForm((current) => ({ ...current, message: event.target.value }))}
                className={`mt-2 min-h-[160px] w-full rounded-[20px] border px-4 py-3 text-sm outline-none transition-colors ${theme.panel} ${theme.text} ${themeMode === 'light' ? 'focus:border-black/30 placeholder:text-black/30' : 'focus:border-white/30 placeholder:text-white/28'}`}
              />
            </label>
            <div className="flex items-center gap-4">
              <button type="submit" className={`inline-flex items-center gap-3 rounded-full border border-white/15 bg-white px-5 py-3 text-sm font-medium tracking-[0.2em] text-black uppercase transition-colors duration-300 hover:bg-white/90 ${status === 'saving' ? 'pointer-events-none opacity-60' : ''}`}>
                {block.content.button_label || strings.sendInquiry}
              </button>
              <AnimatePresence mode="wait">
                {status === 'success' ? <motion.p key="success" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className={`text-sm ${theme.muted}`}>{block.content.success_message || strings.messageSent}</motion.p> : null}
                {status === 'error' ? <motion.p key="error" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="text-sm text-red-200">{errorMessage}</motion.p> : null}
              </AnimatePresence>
            </div>
          </form>
        </div>
      </div>
    </SectionShell>
  )
}

export function SectionRenderer({ block, entry, page, themeMode }: SectionRendererProps) {
  switch (block.type) {
    case 'Hero':
      return <HeroSection block={block} themeMode={themeMode} />
    case 'BentoGrid':
      return <BentoGridSection block={block} themeMode={themeMode} />
    case 'ServiceList':
      return <ServiceListSection block={block} themeMode={themeMode} />
    case 'PortfolioGallery':
      return <PortfolioGallerySection block={block} entry={entry} themeMode={themeMode} />
    case 'InteractiveContact':
      return <InteractiveContactSection block={block} entry={entry} page={page} themeMode={themeMode} />
    case 'RichText':
      return <RichTextSection block={block} themeMode={themeMode} />
    case 'StatsStrip':
      return <StatsStripSection block={block} themeMode={themeMode} />
    case 'TestimonialCards':
      return <TestimonialCardsSection block={block} themeMode={themeMode} />
    case 'LogoCloud':
      return <LogoCloudSection block={block} themeMode={themeMode} />
    case 'SplitContent':
      return <SplitContentSection block={block} themeMode={themeMode} />
    case 'FAQ':
      return <FAQSection block={block} themeMode={themeMode} />
    case 'CTASection':
      return <CTASection block={block} themeMode={themeMode} />
    default:
      return null
  }
}
