import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { PageBuilder } from '../components/PageBuilder'
import { CloudinaryImage } from '../components/CloudinaryImage'
import { MagneticButton } from '../components/MagneticButton'
import { useUI } from '../context/UIContext'
import { canAccessAdmin, signInWithGoogle, signOutAdmin, watchAdminAuth } from '../services/adminAuth'
import {
  blockLibrary,
  createDefaultFooterConfig,
  createDefaultNavConfig,
  createDefaultSiteSettings,
  createEmptyBlock,
  createPage,
  createTemplateSite,
  normalizeEntrySite,
} from '../lib/siteBuilder'
import {
  createEntry,
  createNews,
  createPerson,
  deleteEntry,
  deleteNews,
  deletePerson,
  getAdminContent,
  updateCompany,
  updateEntry,
  updateLogoLibrary,
  updateNews,
  updatePerson,
  uploadCloudinaryImage,
} from '../services/site'
import type {
  AdminContentPayload,
  BlockLibraryItem,
  CompanyProfile,
  CoverageMap,
  CoverageProvinceStatus,
  LayoutBlock,
  NewsArticleDetail,
  PersonProfile,
  PortfolioEntry,
  PreviewDevice,
  SiteStyleProps,
  SubsidiaryFooterConfig,
  SubsidiaryNavConfig,
  SubsidiaryPage,
  SubsidiarySiteSettings,
  SubsidiaryTemplateKey,
} from '../types/portfolio'
import type { User } from 'firebase/auth'

type AdminTab = 'company' | 'coverage' | 'entries' | 'people' | 'news' | 'logos'

type CompanyForm = Omit<CompanyProfile, 'pillars' | 'stats' | 'logo_library'> & {
  pillarsText: string
  statsText: string
  coverageMapText: string
}

type CoverageProvinceForm = {
  province_code: string
  province_name: string
  status: CoverageProvinceStatus
  citiesText: string
}

type CoverageMapForm = {
  title: string
  description: string
  provinces: CoverageProvinceForm[]
}

type LogoLibraryForm = Array<{ name: string; public_id: string }>

type PersonForm = Omit<PersonProfile, 'social_links'> & {
  tiktok: string
  instagram: string
  linkedin: string
  youtube: string
}

type NewsTextValue = string | { id?: string; en?: string }

type NewsForm = {
  id?: string
  slug: string
  titleId: string
  titleEn: string
  categoryId: string
  categoryEn: string
  excerptId: string
  excerptEn: string
  published_at: string
  read_time: string
  cloudinary_public_id: string
  featured: boolean
  display_order: number
  bodyHtmlId: string
  bodyHtmlEn: string
  relatedSlugsText: string
}

const templateOptions: Array<{ value: SubsidiaryTemplateKey; label: string }> = [
  { value: 'blank', label: 'Blank' },
  { value: 'modern', label: 'Modern' },
  { value: 'minimalist', label: 'Minimalist' },
  { value: 'editorial', label: 'Editorial' },
  { value: 'luxury', label: 'Luxury' },
]

const previewDevices: PreviewDevice[] = ['desktop', 'tablet', 'mobile']
const COVERAGE_STATUS_OPTIONS: Array<{ value: CoverageProvinceStatus; label: string }> = [
  { value: 'active', label: 'Active' },
  { value: 'planned', label: 'Planned' },
]
const SVG_PROVINCE_CODE_OPTIONS = [
  'ACEH',
  'SUMUT',
  'SUMBAR',
  'RIAU',
  'JAMBI',
  'SUMSEL',
  'BENGKULU',
  'LAMPUNG',
  'KEPRI',
  'BABEL',
  'BANTEN',
  'DKI',
  'JABAR',
  'JATENG',
  'DIY',
  'JATIM',
  'BALI',
  'NTB',
  'NTT',
  'KALBAR',
  'KALTENG',
  'KALSEL',
  'KALTIM',
  'KALUT',
  'SULUT',
  'GORONTALO',
  'SULTENG',
  'SULBAR',
  'SULSEL',
  'SULTRA',
  'MALUKU',
  'MALUT',
  'PAPBAR',
  'PAPUA',
]

const deviceFrameClassName: Record<PreviewDevice, string> = {
  desktop: 'w-full',
  tablet: 'mx-auto w-[780px] max-w-full',
  mobile: 'mx-auto w-[390px] max-w-full',
}

const prettyJson = (value: unknown) => JSON.stringify(value, null, 2)

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function cloneValue<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function normalizeNewsText(value: NewsTextValue | undefined) {
  if (typeof value === 'string') {
    return { id: value, en: '' }
  }

  if (!value || typeof value !== 'object') {
    return { id: '', en: '' }
  }

  return {
    id: typeof value.id === 'string' ? value.id : '',
    en: typeof value.en === 'string' ? value.en : '',
  }
}

function normalizeSocialUrl(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith('//')) return `https:${trimmed}`
  return `https://${trimmed}`
}

function buildLocalizedValue(id: string, en: string) {
  const nextId = id.trim()
  const nextEn = en.trim()

  if (nextId && nextEn) {
    return { id: nextId, en: nextEn }
  }

  return nextId || nextEn
}

function resolveNewsText(value: NewsTextValue | undefined, locale: 'id' | 'en' = 'id') {
  const localized = normalizeNewsText(value)
  return locale === 'en' ? localized.en || localized.id : localized.id || localized.en
}

function toTitleCase(value: string) {
  return value
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

function createNewEntry(): PortfolioEntry {
  const seeded = createTemplateSite('blank', 'New Subsidiary')

  return {
    slug: '',
    name: 'New Subsidiary',
    tagline: '',
    description: '',
    industry: 'New venture',
    kind: 'business',
    cloudinary_folder_path: '',
    banner_image_public_id: '',
    ...seeded,
    social_links: {},
    project_mode: 'builder',
    external_url: '',
    external_cta_label: 'Visit project',
    external_link_behavior: 'subdomain-alias',
    show_on_home: true,
    display_order: 0,
  }
}

function companyFormFromValue(company?: CompanyProfile): CompanyForm {
  return {
    name: company?.name ?? '',
    label: company?.label ?? '',
    headline: company?.headline ?? '',
    description: company?.description ?? '',
    story: company?.story ?? '',
    mission: company?.mission ?? '',
    vision: company?.vision ?? '',
    pillarsText: (company?.pillars ?? []).join('\n'),
    statsText: prettyJson(company?.stats ?? []),
    coverageMapText: '',
  }
}

function companyFormFromPayload(payload?: AdminContentPayload | null): CompanyForm {
  const base = companyFormFromValue(payload?.company)
  return {
    ...base,
    coverageMapText: prettyJson(payload?.coverage_map ?? {}),
  }
}

function createCoverageProvinceForm(): CoverageProvinceForm {
  return {
    province_code: '',
    province_name: '',
    status: 'active',
    citiesText: '',
  }
}

function coverageMapFormFromValue(value?: CoverageMap): CoverageMapForm {
  return {
    title: value?.title ?? '',
    description: value?.description ?? '',
    provinces: (value?.provinces ?? []).map((province) => ({
      province_code: province.province_code,
      province_name: province.province_name,
      status: province.status,
      citiesText: province.cities.map((city) => city.name).join('\n'),
    })),
  }
}

function coverageMapPreview(form: CoverageMapForm) {
  return prettyJson(coverageMapPayload(form) ?? {})
}

function coverageMapPayload(form: CoverageMapForm): CoverageMap | undefined {
  const title = form.title.trim()
  const description = form.description.trim()
  const provinces = form.provinces
    .map((province) => {
      const province_code = province.province_code.trim().toUpperCase()
      const province_name = province.province_name.trim()
      if (!province_code || !province_name) {
        return null
      }

      return {
        province_code,
        province_name,
        status: province.status,
        cities: province.citiesText
          .split('\n')
          .map((city) => city.trim())
          .filter(Boolean)
          .map((name) => ({ name })),
      }
    })
    .filter((province): province is CoverageMap['provinces'][number] => province !== null)

  if (!title || !description || provinces.length === 0) {
    return undefined
  }

  return {
    title,
    description,
    provinces,
  }
}

function validateCoverageMapForm(form: CoverageMapForm) {
  const errors: string[] = []
  const seenCodes = new Set<string>()

  if (!form.title.trim()) {
    errors.push('Coverage map title is required.')
  }

  if (!form.description.trim()) {
    errors.push('Coverage map description is required.')
  }

  if (form.provinces.length === 0) {
    errors.push('Add at least one province to the coverage map.')
  }

  form.provinces.forEach((province, index) => {
    const provinceCode = province.province_code.trim().toUpperCase()
    if (!provinceCode) {
      errors.push(`Province ${index + 1}: province code is required.`)
      return
    }

    if (!SVG_PROVINCE_CODE_OPTIONS.includes(provinceCode)) {
      errors.push(`Province ${index + 1}: ${provinceCode} is not mapped in the SVG.`)
    }

    if (seenCodes.has(provinceCode)) {
      errors.push(`Province ${index + 1}: ${provinceCode} is duplicated.`)
    }
    seenCodes.add(provinceCode)

    if (!province.province_name.trim()) {
      errors.push(`Province ${index + 1}: province name is required.`)
    }
  })

  return errors
}

function personFormFromValue(person?: PersonProfile): PersonForm {
  const socialLinks = person?.social_links ?? {}

  return {
    id: person?.id,
    slug: person?.slug ?? '',
    name: person?.name ?? '',
    role: person?.role ?? '',
    bio: person?.bio ?? '',
    focus: person?.focus ?? '',
    contribution: person?.contribution ?? '',
    cloudinary_public_id: person?.cloudinary_public_id ?? '',
    organization_logo_public_id: person?.organization_logo_public_id ?? '',
    display_order: person?.display_order ?? 0,
    tiktok: socialLinks.tiktok ?? '',
    instagram: socialLinks.instagram ?? '',
    linkedin: socialLinks.linkedin ?? '',
    youtube: socialLinks.youtube ?? '',
  }
}

function newsFormFromValue(article?: NewsArticleDetail): NewsForm {
  const title = normalizeNewsText(article?.title as NewsTextValue | undefined)
  const category = normalizeNewsText(article?.category as NewsTextValue | undefined)
  const excerpt = normalizeNewsText(article?.excerpt as NewsTextValue | undefined)
  const bodyHtml = normalizeNewsText(article?.body_html as NewsTextValue | undefined)

  return {
    id: article?.id,
    slug: article?.slug ?? '',
    titleId: title.id,
    titleEn: title.en,
    categoryId: category.id,
    categoryEn: category.en,
    excerptId: excerpt.id,
    excerptEn: excerpt.en,
    published_at: article?.published_at ?? '',
    read_time: article?.read_time ?? '',
    cloudinary_public_id: article?.cloudinary_public_id ?? '',
    featured: article?.featured ?? true,
    display_order: article?.display_order ?? 0,
    bodyHtmlId: bodyHtml.id,
    bodyHtmlEn: bodyHtml.en,
    relatedSlugsText: (article?.related_slugs ?? []).join('\n'),
  }
}

function companyPayload(
  form: CompanyForm,
  coverageMapForm: CoverageMapForm,
): Omit<CompanyProfile, 'logo_library'> & { coverage_map?: CoverageMap } {
  return {
    name: form.name.trim(),
    label: form.label.trim(),
    headline: form.headline.trim(),
    description: form.description.trim(),
    story: form.story.trim(),
    mission: form.mission.trim(),
    vision: form.vision.trim(),
    pillars: form.pillarsText.split('\n').map((item) => item.trim()).filter(Boolean),
    stats: parseJson<Array<{ label: string; value: string }>>(form.statsText, []),
    coverage_map: coverageMapPayload(coverageMapForm),
  }
}

function personPayload(form: PersonForm): PersonProfile {
  const slug = form.slug.trim() || slugify(form.name) || 'person'
  const social_links = {
    tiktok: normalizeSocialUrl(form.tiktok),
    instagram: normalizeSocialUrl(form.instagram),
    linkedin: normalizeSocialUrl(form.linkedin),
    youtube: normalizeSocialUrl(form.youtube),
  }

  return {
    id: form.id,
    slug,
    name: form.name.trim(),
    role: form.role.trim(),
    bio: form.bio.trim(),
    focus: form.focus.trim(),
    contribution: form.contribution.trim(),
    cloudinary_public_id: form.cloudinary_public_id.trim(),
    organization_logo_public_id: (form.organization_logo_public_id ?? '').trim(),
    display_order: Number(form.display_order) || 0,
    social_links: Object.fromEntries(Object.entries(social_links).filter(([, href]) => href)),
  }
}

function newsPayload(form: NewsForm): NewsArticleDetail {
  const title = buildLocalizedValue(form.titleId, form.titleEn)
  const category = buildLocalizedValue(form.categoryId, form.categoryEn)
  const excerpt = buildLocalizedValue(form.excerptId, form.excerptEn)
  const body_html = buildLocalizedValue(form.bodyHtmlId, form.bodyHtmlEn)

  return {
    id: form.id,
    slug: form.slug.trim(),
    title,
    category,
    excerpt,
    published_at: form.published_at.trim(),
    read_time: form.read_time.trim(),
    cloudinary_public_id: form.cloudinary_public_id.trim(),
    featured: form.featured,
    display_order: Number(form.display_order) || 0,
    body_html,
    related_slugs: form.relatedSlugsText.split('\n').map((item) => item.trim()).filter(Boolean),
  } as unknown as NewsArticleDetail
}

function parseJson<T>(text: string, fallback: T): T {
  const trimmed = text.trim()
  if (!trimmed) return fallback
  try {
    return JSON.parse(trimmed) as T
  } catch {
    return fallback
  }
}

function applyEntryPatch(entry: PortfolioEntry, patch: Partial<PortfolioEntry>) {
  return normalizeEntrySite({
    ...entry,
    ...patch,
  })
}

function updatePageList(
  entry: PortfolioEntry,
  mutate: (pages: SubsidiaryPage[]) => SubsidiaryPage[],
) {
  const normalized = normalizeEntrySite(entry)
  const nextPages = mutate(cloneValue(normalized.pages ?? []))
  const homeExists = nextPages.some((page) => page.is_home)
  if (!homeExists && nextPages[0]) {
    nextPages[0].is_home = true
  }
  return normalizeEntrySite({
    ...normalized,
    pages: nextPages.map((page, index) => ({
      ...page,
      show_in_nav: page.show_in_nav ?? true,
      is_home: page.is_home || (!homeExists && index === 0),
      seo: page.seo ?? { title: page.title, description: '' },
      layout_config: page.layout_config ?? [],
    })),
  })
}

function getPagePath(page: SubsidiaryPage) {
  return page.is_home ? '/' : `/${page.slug}`
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
}: {
  label: string
  value: string | number
  onChange: (value: string) => void
  type?: string
  placeholder?: string
}) {
  return (
    <label className="block">
      <span className="text-[11px] tracking-[0.24em] text-white/45 uppercase">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="mt-2 w-full rounded-[18px] border border-white/12 bg-white/5 px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-white/28 focus:border-white/28 focus:bg-white/8"
      />
    </label>
  )
}

function TextArea({
  label,
  value,
  onChange,
  placeholder,
  rows = 5,
  readOnly = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  rows?: number
  readOnly?: boolean
}) {
  return (
    <label className="block">
      <span className="text-[11px] tracking-[0.24em] text-white/45 uppercase">{label}</span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={rows}
        readOnly={readOnly}
        className="mt-2 min-h-[120px] w-full rounded-[18px] border border-white/12 bg-white/5 px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-white/28 focus:border-white/28 focus:bg-white/8"
      />
    </label>
  )
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const selectedOption = options.find((option) => option.value === value) ?? options[0]

  useEffect(() => {
    if (!open) {
      return
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [open])

  return (
    <div ref={rootRef} className="relative block">
      <span className="text-[11px] tracking-[0.24em] text-white/45 uppercase">{label}</span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="mt-2 flex w-full items-center justify-between gap-4 rounded-[18px] border border-white/12 bg-white/5 px-4 py-3 text-left text-sm text-white outline-none transition-colors hover:bg-white/8 focus:border-white/28"
      >
        <span className="truncate">{selectedOption?.label ?? 'Select option'}</span>
        <span className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`}>v</span>
      </button>
      {open ? (
        <div className="absolute z-30 mt-2 max-h-64 w-full overflow-auto rounded-[18px] border border-white/12 bg-black/95 shadow-2xl backdrop-blur">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                onChange(option.value)
                setOpen(false)
              }}
              className={`block w-full px-4 py-3 text-left text-sm transition-colors ${
                option.value === value ? 'bg-white text-black' : 'text-white hover:bg-white/8'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-[18px] border border-white/10 bg-white/4 px-4 py-3 text-sm text-white/78">
      <span>{label}</span>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 rounded-full transition-colors ${
          checked ? 'bg-white' : 'bg-white/12'
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full transition-all ${
            checked ? 'left-6 bg-black' : 'left-1 bg-white'
          }`}
        />
      </button>
    </label>
  )
}

function SectionCard({
  title,
  children,
  actions,
}: {
  title: string
  children: ReactNode
  actions?: ReactNode
}) {
  return (
    <section className="rounded-[24px] border border-white/10 bg-white/4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h3 className="text-sm tracking-[0.22em] text-white/55 uppercase">{title}</h3>
        {actions}
      </div>
      <div className="mt-5 grid gap-4">{children}</div>
    </section>
  )
}

function SidebarButton({
  active,
  title,
  subtitle,
  onClick,
}: {
  active: boolean
  title: string
  subtitle: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-[20px] border px-4 py-4 text-left transition-colors ${
        active ? 'border-white bg-white text-black' : 'border-white/12 bg-white/4 text-white hover:bg-white/8'
      }`}
    >
      <div className="font-medium">{title}</div>
      <div className={`mt-2 text-xs tracking-[0.22em] uppercase ${active ? 'text-black/60' : 'text-white/45'}`}>
        {subtitle}
      </div>
    </button>
  )
}

function TabButton({
  active,
  label,
  onClick,
}: {
  active: boolean
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-5 py-3 text-xs tracking-[0.28em] uppercase transition-colors ${
        active ? 'border-white bg-white text-black' : 'border-white/12 bg-white/4 text-white/72 hover:bg-white/8'
      }`}
    >
      {label}
    </button>
  )
}

function MiniAction({
  label,
  onClick,
}: {
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-white/12 bg-white/4 px-3 py-2 text-[10px] tracking-[0.24em] text-white/76 uppercase transition-colors hover:bg-white/8"
    >
      {label}
    </button>
  )
}

function SpinnerGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-4 w-4 animate-spin text-current"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <circle cx="12" cy="12" r="9" className="opacity-25" />
      <path d="M21 12a9 9 0 0 1-9 9" className="opacity-90" strokeLinecap="round" />
    </svg>
  )
}

function CheckGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 text-current" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function sanitizeCloudinarySegment(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function buildCloudinaryPublicId(folder: string, file: File, existingPublicId?: string) {
  const current = existingPublicId?.trim()
  if (current) {
    return current
  }

  const fileBase = sanitizeCloudinarySegment(file.name.replace(/\.[^.]+$/, '')) || 'upload'
  const uniquePart = Math.random().toString(36).slice(2, 8)
  const folderName = folder.trim().replace(/\/+$/g, '') || 'rinzgroup'
  return `${folderName}/${fileBase}-${uniquePart}`
}

function DropzoneShell({
  title,
  description,
  isDragging,
  isUploading,
  onClick,
  onDrop,
  onDragEnter,
  onDragLeave,
}: {
  title: string
  description: string
  isDragging: boolean
  isUploading: boolean
  onClick: () => void
  onDrop: (files: FileList) => void
  onDragEnter?: () => void
  onDragLeave?: () => void
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onClick()
        }
      }}
      onDragEnter={(event) => {
        event.preventDefault()
        onDragEnter?.()
      }}
      onDragLeave={(event) => {
        event.preventDefault()
        onDragLeave?.()
      }}
      onDragOver={(event) => {
        event.preventDefault()
      }}
      onDrop={(event) => {
        event.preventDefault()
        if (event.dataTransfer.files.length) {
          onDrop(event.dataTransfer.files)
        }
      }}
      className={`cursor-pointer rounded-[22px] border border-dashed px-4 py-5 transition-colors ${
        isDragging ? 'border-white bg-white/10' : 'border-white/14 bg-black/20 hover:bg-white/6'
      }`}
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-white">{title}</p>
          <span className="text-[10px] tracking-[0.24em] text-white/42 uppercase">
            {isUploading ? 'Uploading...' : 'Drop here'}
          </span>
        </div>
        <p className="text-sm leading-6 text-white/58">{description}</p>
      </div>
    </div>
  )
}

function CloudinaryImageField({
  label,
  value,
  folder,
  onChange,
  previewAlt,
}: {
  label: string
  value: string
  folder: string
  onChange: (value: string) => void
  previewAlt: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState('')

  const uploadFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('image/')) {
        setError('Please upload an image file.')
        return
      }

      setIsUploading(true)
      setError('')

      try {
        const publicId = buildCloudinaryPublicId(folder, file, value)
        const result = await uploadCloudinaryImage(file, {
          folder,
          public_id: publicId,
          overwrite: true,
        })
        onChange(result.public_id)
      } catch (uploadError) {
        setError(uploadError instanceof Error ? uploadError.message : 'Upload failed.')
      } finally {
        setIsUploading(false)
      }
    },
    [folder, onChange, value],
  )

  return (
    <div className="rounded-[22px] border border-white/10 bg-white/4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[11px] tracking-[0.24em] text-white/45 uppercase">{label}</span>
        {value ? (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-[10px] tracking-[0.24em] text-white/48 uppercase transition-colors hover:text-white"
          >
            Clear image
          </button>
        ) : null}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) {
            void uploadFile(file)
          }
          event.target.value = ''
        }}
      />
      <div className="mt-3 grid gap-4">
        <DropzoneShell
          title={value ? 'Replace this image' : 'Drop an image here'}
          description={`Uploads straight to Cloudinary. Folder: ${folder || 'rinzgroup'}`}
          isDragging={isDragging}
          isUploading={isUploading}
          onClick={() => inputRef.current?.click()}
          onDragEnter={() => setIsDragging(true)}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(files) => {
            const file = files[0]
            if (file) {
              void uploadFile(file)
            }
          }}
        />
        {value ? (
          <div className="overflow-hidden rounded-[20px] border border-white/10 bg-black/25">
            <CloudinaryImage publicId={value} alt={previewAlt} className="h-52 w-full object-cover" width={1200} />
          </div>
        ) : (
          <div className="rounded-[20px] border border-white/10 bg-black/20 px-4 py-8 text-sm text-white/45">
            No image uploaded yet.
          </div>
        )}
        {error ? <p className="text-xs leading-6 text-red-300">{error}</p> : null}
      </div>
    </div>
  )
}

function CloudinaryGalleryField({
  label,
  values,
  folder,
  onChange,
}: {
  label: string
  values: string[]
  folder: string
  onChange: (values: string[]) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState('')

  const uploadFiles = useCallback(
    async (files: FileList) => {
      const nextFiles = Array.from(files).filter((file) => file.type.startsWith('image/'))
      if (!nextFiles.length) {
        setError('Please upload image files only.')
        return
      }

      setIsUploading(true)
      setError('')

      try {
        const uploaded = await Promise.all(
          nextFiles.map(async (file) => {
            const publicId = buildCloudinaryPublicId(folder, file)
            const result = await uploadCloudinaryImage(file, {
              folder,
              public_id: publicId,
              overwrite: true,
            })
            return result.public_id
          }),
        )
        onChange([...values, ...uploaded])
      } catch (uploadError) {
        setError(uploadError instanceof Error ? uploadError.message : 'Upload failed.')
      } finally {
        setIsUploading(false)
      }
    },
    [folder, onChange, values],
  )

  return (
    <div className="rounded-[22px] border border-white/10 bg-white/4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[11px] tracking-[0.24em] text-white/45 uppercase">{label}</span>
        <button
          type="button"
          onClick={() => onChange([])}
          className="text-[10px] tracking-[0.24em] text-white/48 uppercase transition-colors hover:text-white"
        >
          Clear all
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => {
          if (event.target.files?.length) {
            void uploadFiles(event.target.files)
          }
          event.target.value = ''
        }}
      />
      <div className="mt-3 grid gap-4">
        <DropzoneShell
          title={values.length ? 'Add more images' : 'Drop gallery images here'}
          description={`Uploads into ${folder || 'rinzgroup'}. You can drop several images at once.`}
          isDragging={isDragging}
          isUploading={isUploading}
          onClick={() => inputRef.current?.click()}
          onDragEnter={() => setIsDragging(true)}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(files) => {
            void uploadFiles(files)
          }}
        />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {values.map((publicId, index) => (
            <div key={`${publicId}-${index}`} className="overflow-hidden rounded-[18px] border border-white/10 bg-black/25">
              <CloudinaryImage publicId={publicId} alt={`${label} ${index + 1}`} className="h-36 w-full object-cover" width={900} />
              <div className="flex items-center justify-between gap-3 px-3 py-3">
                <span className="truncate text-xs text-white/55">{publicId}</span>
                <button
                  type="button"
                  onClick={() => onChange(values.filter((_, itemIndex) => itemIndex !== index))}
                  className="text-[10px] tracking-[0.24em] text-white/48 uppercase transition-colors hover:text-white"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
        {error ? <p className="text-xs leading-6 text-red-300">{error}</p> : null}
      </div>
    </div>
  )
}

function LogoLibraryField({
  label,
  items,
  folder,
  onChange,
}: {
  label: string
  items: Array<{ name: string; public_id: string }>
  folder: string
  onChange: (items: Array<{ name: string; public_id: string }>) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const uploadFiles = useCallback(
    async (files: FileList) => {
      const nextFiles = Array.from(files).filter((file) => file.type.startsWith('image/'))
      if (!nextFiles.length) {
        setError('Please upload image files only.')
        return
      }

      setIsUploading(true)
      setError('')
      setNotice('')

      try {
        const uploaded = await Promise.all(
          nextFiles.map(async (file) => {
            const publicId = buildCloudinaryPublicId(folder, file)
            const result = await uploadCloudinaryImage(file, {
              folder,
              public_id: publicId,
              overwrite: true,
            })
            const fallbackName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim()
            return {
              name: fallbackName || result.public_id.split('/').pop() || 'Logo',
              public_id: result.public_id,
            }
          }),
        )
        onChange([...items, ...uploaded])
        setNotice(`${uploaded.length} logo${uploaded.length === 1 ? '' : 's'} uploaded successfully. Save the library to use them in People.`)
      } catch (uploadError) {
        setError(uploadError instanceof Error ? uploadError.message : 'Upload failed.')
      } finally {
        setIsUploading(false)
      }
    },
    [folder, items, onChange],
  )

  return (
    <div className="rounded-[22px] border border-white/10 bg-white/4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[11px] tracking-[0.24em] text-white/45 uppercase">{label}</span>
        <button
          type="button"
          onClick={() => onChange([])}
          className="text-[10px] tracking-[0.24em] text-white/48 uppercase transition-colors hover:text-white"
        >
          Clear all
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => {
          if (event.target.files?.length) {
            void uploadFiles(event.target.files)
          }
          event.target.value = ''
        }}
      />
      <div className="mt-3 grid gap-4">
        <DropzoneShell
          title={items.length ? 'Add more logos' : 'Drop logo files here'}
          description={`Uploads into ${folder || 'rinzgroup/logos'}. You can drop several images at once.`}
          isDragging={isDragging}
          isUploading={isUploading}
          onClick={() => inputRef.current?.click()}
          onDragEnter={() => setIsDragging(true)}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(files) => {
            void uploadFiles(files)
          }}
        />
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((item, index) => (
            <div key={`${item.public_id}-${index}`} className="rounded-[20px] border border-white/10 bg-black/25 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <Field
                    label="Company name"
                    value={item.name}
                    onChange={(value) =>
                      onChange(
                        items.map((current, itemIndex) =>
                          itemIndex === index ? { ...current, name: value } : current,
                        ),
                      )
                    }
                  />
                  <p className="mt-3 truncate text-[10px] tracking-[0.18em] text-white/42 uppercase">
                    {item.public_id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))}
                  className="text-[10px] tracking-[0.24em] text-white/48 uppercase transition-colors hover:text-white"
                >
                  Remove
                </button>
              </div>
              <div className="mt-4 overflow-hidden rounded-[18px] border border-white/10 bg-black/25">
                <CloudinaryImage publicId={item.public_id} alt={item.name || 'Logo'} className="h-36 w-full object-cover" width={900} />
              </div>
            </div>
          ))}
        </div>
        {notice ? <p className="text-xs leading-6 text-emerald-300">{notice}</p> : null}
        {error ? <p className="text-xs leading-6 text-red-300">{error}</p> : null}
      </div>
    </div>
  )
}

function BlockCatalogButton({
  item,
  onClick,
}: {
  item: BlockLibraryItem
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-[18px] border border-white/10 bg-white/4 p-4 text-left transition-colors hover:bg-white/8"
    >
      <div className="text-xs tracking-[0.22em] text-white/38 uppercase">{item.category}</div>
      <div className="mt-2 text-sm font-medium text-white">{item.label}</div>
      <div className="mt-2 text-sm leading-6 text-white/55">{item.description}</div>
    </button>
  )
}

function PageListCard({
  page,
  active,
  onClick,
}: {
  page: SubsidiaryPage
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-[18px] border px-4 py-4 text-left transition-colors ${
        active ? 'border-white bg-white text-black' : 'border-white/10 bg-white/4 text-white hover:bg-white/8'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium">{page.title || 'Untitled page'}</span>
        {page.is_home ? (
          <span className={`rounded-full px-3 py-1 text-[10px] tracking-[0.22em] uppercase ${active ? 'bg-black text-white' : 'bg-white/10 text-white/70'}`}>
            Home
          </span>
        ) : null}
      </div>
      <div className={`mt-2 text-xs tracking-[0.22em] uppercase ${active ? 'text-black/55' : 'text-white/42'}`}>
        {getPagePath(page)}
      </div>
    </button>
  )
}

function blockStyleField({
  block,
  keyName,
  label,
  onChange,
}: {
  block: LayoutBlock
  keyName: keyof SiteStyleProps
  label: string
  onChange: (block: LayoutBlock) => void
}) {
  return (
    <Field
      label={label}
      value={block.style_props?.[keyName] ?? ''}
      onChange={(value) =>
        onChange({
          ...block,
          style_props: {
            ...(block.style_props ?? {}),
            [keyName]: value,
          },
        })
      }
    />
  )
}

function renderBlockEditor(block: LayoutBlock, onChange: (block: LayoutBlock) => void, folder: string) {
  const styleEditor = (
    <div className="grid gap-4 md:grid-cols-2">
      {blockStyleField({ block, keyName: 'backgroundColor', label: 'Section background', onChange })}
      {blockStyleField({ block, keyName: 'color', label: 'Text color', onChange })}
      {blockStyleField({ block, keyName: 'padding', label: 'Padding', onChange })}
      {blockStyleField({ block, keyName: 'borderRadius', label: 'Border radius', onChange })}
      {blockStyleField({ block, keyName: 'gap', label: 'Gap', onChange })}
      {blockStyleField({ block, keyName: 'minHeight', label: 'Min height', onChange })}
    </div>
  )

  switch (block.type) {
    case 'Hero':
      return (
        <div className="grid gap-5">
          <div className="grid gap-4 md:grid-cols-2">
            <SelectField
              label="Hero variant"
              value={block.variant ?? 'split'}
              onChange={(value) => onChange({ ...block, variant: value as 'split' | 'fullscreen' | 'video' })}
              options={[
                { value: 'split', label: 'Split' },
                { value: 'fullscreen', label: 'Fullscreen' },
                { value: 'video', label: 'Video background' },
              ]}
            />
            <Field
              label="Eyebrow"
              value={block.content.eyebrow ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, eyebrow: value } })}
            />
          </div>
          <TextArea
            label="Title"
            value={block.content.title}
            rows={3}
            onChange={(value) => onChange({ ...block, content: { ...block.content, title: value } })}
          />
          <TextArea
            label="Description"
            value={block.content.description ?? ''}
            rows={4}
            onChange={(value) => onChange({ ...block, content: { ...block.content, description: value } })}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <CloudinaryImageField
                label="Hero image"
                value={block.content.image_public_id ?? ''}
                folder={folder}
                onChange={(value) => onChange({ ...block, content: { ...block.content, image_public_id: value } })}
                previewAlt={block.content.title || 'Hero image'}
              />
            </div>
            <Field
              label="Video public ID"
              value={block.content.video_public_id ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, video_public_id: value } })}
            />
            <Field
              label="Primary CTA label"
              value={block.content.primary_cta_label ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, primary_cta_label: value } })}
            />
            <Field
              label="Primary CTA URL"
              value={block.content.primary_cta_url ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, primary_cta_url: value } })}
            />
            <Field
              label="Secondary CTA label"
              value={block.content.secondary_cta_label ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, secondary_cta_label: value } })}
            />
            <Field
              label="Secondary CTA URL"
              value={block.content.secondary_cta_url ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, secondary_cta_url: value } })}
            />
          </div>
          {styleEditor}
        </div>
      )
    case 'BentoGrid':
      return (
        <div className="grid gap-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Eyebrow"
              value={block.content.eyebrow ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, eyebrow: value } })}
            />
            <Field
              label="Section title"
              value={block.content.title ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, title: value } })}
            />
          </div>
          <div className="grid gap-4">
            {block.content.items.map((item, index) => (
              <div key={`bento-${index}`} className="rounded-[18px] border border-white/10 bg-black/20 p-4">
                <div className="mb-4 flex flex-wrap gap-2">
                  <MiniAction
                    label="Remove"
                    onClick={() =>
                      onChange({
                        ...block,
                        content: { ...block.content, items: block.content.items.filter((_, itemIndex) => itemIndex !== index) },
                      })
                    }
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field
                    label="Card title"
                    value={item.title}
                    onChange={(value) =>
                      onChange({
                        ...block,
                        content: {
                          ...block.content,
                          items: block.content.items.map((current, itemIndex) =>
                            itemIndex === index ? { ...current, title: value } : current,
                          ),
                        },
                      })
                    }
                  />
                  <SelectField
                    label="Span"
                    value={item.span ?? '1x1'}
                    onChange={(value) =>
                      onChange({
                        ...block,
                        content: {
                          ...block.content,
                          items: block.content.items.map((current, itemIndex) =>
                            itemIndex === index ? { ...current, span: value as '1x1' | '2x1' | '1x2' | '2x2' } : current,
                          ),
                        },
                      })
                    }
                    options={[
                      { value: '1x1', label: '1x1' },
                      { value: '2x1', label: '2x1' },
                      { value: '1x2', label: '1x2' },
                      { value: '2x2', label: '2x2' },
                    ]}
                  />
                  <Field
                    label="Metric"
                    value={item.metric ?? ''}
                    onChange={(value) =>
                      onChange({
                        ...block,
                        content: {
                          ...block.content,
                          items: block.content.items.map((current, itemIndex) =>
                            itemIndex === index ? { ...current, metric: value } : current,
                          ),
                        },
                      })
                    }
                  />
                  <div className="md:col-span-2">
                    <CloudinaryImageField
                      label="Card image"
                      value={item.cloudinary_public_id ?? ''}
                      folder={folder}
                      onChange={(value) =>
                        onChange({
                          ...block,
                          content: {
                            ...block.content,
                            items: block.content.items.map((current, itemIndex) =>
                              itemIndex === index ? { ...current, cloudinary_public_id: value } : current,
                            ),
                          },
                        })
                      }
                      previewAlt={item.title || `Card ${index + 1}`}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <TextArea
                      label="Description"
                      value={item.description}
                      rows={3}
                      onChange={(value) =>
                        onChange({
                          ...block,
                          content: {
                            ...block.content,
                            items: block.content.items.map((current, itemIndex) =>
                              itemIndex === index ? { ...current, description: value } : current,
                            ),
                          },
                        })
                      }
                    />
                  </div>
                </div>
              </div>
            ))}
            <MiniAction
              label="Add Bento Card"
              onClick={() =>
                onChange({
                  ...block,
                  content: {
                    ...block.content,
                    items: [...block.content.items, { title: 'New card', description: 'Describe this card.', span: '1x1' }],
                  },
                })
              }
            />
          </div>
          {styleEditor}
        </div>
      )
    case 'ServiceList':
      return (
        <div className="grid gap-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Eyebrow"
              value={block.content.eyebrow ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, eyebrow: value } })}
            />
            <SelectField
              label="Layout"
              value={block.variant ?? 'cards'}
              onChange={(value) => onChange({ ...block, variant: value as 'list' | 'cards' })}
              options={[
                { value: 'cards', label: 'Cards' },
                { value: 'list', label: 'Minimal list' },
              ]}
            />
          </div>
          <Field
            label="Section title"
            value={block.content.title ?? ''}
            onChange={(value) => onChange({ ...block, content: { ...block.content, title: value } })}
          />
          <div className="grid gap-4">
            {block.content.services.map((service, index) => (
              <div key={`service-${index}`} className="rounded-[18px] border border-white/10 bg-black/20 p-4">
                <div className="mb-4 flex flex-wrap gap-2">
                  <MiniAction
                    label="Remove"
                    onClick={() =>
                      onChange({
                        ...block,
                        content: { ...block.content, services: block.content.services.filter((_, itemIndex) => itemIndex !== index) },
                      })
                    }
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field
                    label="Service name"
                    value={service.name}
                    onChange={(value) =>
                      onChange({
                        ...block,
                        content: {
                          ...block.content,
                          services: block.content.services.map((current, itemIndex) =>
                            itemIndex === index ? { ...current, name: value } : current,
                          ),
                        },
                      })
                    }
                  />
                  <Field
                    label="Short detail"
                    value={service.detail ?? ''}
                    onChange={(value) =>
                      onChange({
                        ...block,
                        content: {
                          ...block.content,
                          services: block.content.services.map((current, itemIndex) =>
                            itemIndex === index ? { ...current, detail: value } : current,
                          ),
                        },
                      })
                    }
                  />
                  <div className="md:col-span-2">
                    <TextArea
                      label="Description"
                      value={service.description}
                      rows={3}
                      onChange={(value) =>
                        onChange({
                          ...block,
                          content: {
                            ...block.content,
                            services: block.content.services.map((current, itemIndex) =>
                              itemIndex === index ? { ...current, description: value } : current,
                            ),
                          },
                        })
                      }
                    />
                  </div>
                </div>
              </div>
            ))}
            <MiniAction
              label="Add Service"
              onClick={() =>
                onChange({
                  ...block,
                  content: {
                    ...block.content,
                    services: [...block.content.services, { name: 'New service', description: 'Describe the offer.' }],
                  },
                })
              }
            />
          </div>
          {styleEditor}
        </div>
      )
    case 'PortfolioGallery':
      return (
        <div className="grid gap-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Eyebrow"
              value={block.content.eyebrow ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, eyebrow: value } })}
            />
            <Field
              label="Section title"
              value={block.content.title ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, title: value } })}
            />
            <Field
              label="Cloudinary folder"
              value={block.content.cloudinary_folder_path ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, cloudinary_folder_path: value } })}
            />
          </div>
          <CloudinaryGalleryField
            label="Gallery images"
            values={block.content.image_ids ?? []}
            folder={block.content.cloudinary_folder_path || folder}
            onChange={(value) => onChange({ ...block, content: { ...block.content, image_ids: value } })}
          />
          {styleEditor}
        </div>
      )
    case 'InteractiveContact':
      return (
        <div className="grid gap-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Eyebrow"
              value={block.content.eyebrow ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, eyebrow: value } })}
            />
            <Field
              label="Button label"
              value={block.content.button_label ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, button_label: value } })}
            />
          </div>
          <Field
            label="Title"
            value={block.content.title ?? ''}
            onChange={(value) => onChange({ ...block, content: { ...block.content, title: value } })}
          />
          <TextArea
            label="Description"
            value={block.content.description ?? ''}
            rows={4}
            onChange={(value) => onChange({ ...block, content: { ...block.content, description: value } })}
          />
          <Field
            label="Success message"
            value={block.content.success_message ?? ''}
            onChange={(value) => onChange({ ...block, content: { ...block.content, success_message: value } })}
          />
          {styleEditor}
        </div>
      )
    case 'RichText':
      return (
        <div className="grid gap-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Eyebrow"
              value={block.content.eyebrow ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, eyebrow: value } })}
            />
            <Field
              label="Section title"
              value={block.content.title ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, title: value } })}
            />
          </div>
          <TextArea
            label="Body HTML"
            value={block.content.body_html}
            rows={10}
            onChange={(value) => onChange({ ...block, content: { ...block.content, body_html: value } })}
          />
          {styleEditor}
        </div>
      )
    case 'StatsStrip':
      return (
        <div className="grid gap-5">
          <Field
            label="Eyebrow"
            value={block.content.eyebrow ?? ''}
            onChange={(value) => onChange({ ...block, content: { ...block.content, eyebrow: value } })}
          />
          <div className="grid gap-4">
            {block.content.stats.map((item, index) => (
              <div key={`stat-${index}`} className="grid gap-4 rounded-[18px] border border-white/10 bg-black/20 p-4 md:grid-cols-[1fr_1fr_auto]">
                <Field
                  label="Label"
                  value={item.label}
                  onChange={(value) =>
                    onChange({
                      ...block,
                      content: {
                        ...block.content,
                        stats: block.content.stats.map((current, itemIndex) =>
                          itemIndex === index ? { ...current, label: value } : current,
                        ),
                      },
                    })
                  }
                />
                <Field
                  label="Value"
                  value={item.value}
                  onChange={(value) =>
                    onChange({
                      ...block,
                      content: {
                        ...block.content,
                        stats: block.content.stats.map((current, itemIndex) =>
                          itemIndex === index ? { ...current, value } : current,
                        ),
                      },
                    })
                  }
                />
                <div className="pt-6">
                  <MiniAction
                    label="Remove"
                    onClick={() =>
                      onChange({
                        ...block,
                        content: { ...block.content, stats: block.content.stats.filter((_, itemIndex) => itemIndex !== index) },
                      })
                    }
                  />
                </div>
              </div>
            ))}
            <MiniAction
              label="Add Stat"
              onClick={() =>
                onChange({
                  ...block,
                  content: { ...block.content, stats: [...block.content.stats, { label: 'New stat', value: '48' }] },
                })
              }
            />
          </div>
          {styleEditor}
        </div>
      )
    case 'TestimonialCards':
      return (
        <div className="grid gap-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Eyebrow"
              value={block.content.eyebrow ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, eyebrow: value } })}
            />
            <Field
              label="Section title"
              value={block.content.title ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, title: value } })}
            />
          </div>
          <div className="grid gap-4">
            {block.content.testimonials.map((item, index) => (
              <div key={`testimonial-${index}`} className="rounded-[18px] border border-white/10 bg-black/20 p-4">
                <div className="mb-4 flex justify-end">
                  <MiniAction
                    label="Remove"
                    onClick={() =>
                      onChange({
                        ...block,
                        content: {
                          ...block.content,
                          testimonials: block.content.testimonials.filter((_, itemIndex) => itemIndex !== index),
                        },
                      })
                    }
                  />
                </div>
                <TextArea
                  label="Quote"
                  value={item.quote}
                  rows={4}
                  onChange={(value) =>
                    onChange({
                      ...block,
                      content: {
                        ...block.content,
                        testimonials: block.content.testimonials.map((current, itemIndex) =>
                          itemIndex === index ? { ...current, quote: value } : current,
                        ),
                      },
                    })
                  }
                />
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <Field
                    label="Author"
                    value={item.author}
                    onChange={(value) =>
                      onChange({
                        ...block,
                        content: {
                          ...block.content,
                          testimonials: block.content.testimonials.map((current, itemIndex) =>
                            itemIndex === index ? { ...current, author: value } : current,
                          ),
                        },
                      })
                    }
                  />
                  <Field
                    label="Role"
                    value={item.role ?? ''}
                    onChange={(value) =>
                      onChange({
                        ...block,
                        content: {
                          ...block.content,
                          testimonials: block.content.testimonials.map((current, itemIndex) =>
                            itemIndex === index ? { ...current, role: value } : current,
                          ),
                        },
                      })
                    }
                  />
                </div>
              </div>
            ))}
            <MiniAction
              label="Add Testimonial"
              onClick={() =>
                onChange({
                  ...block,
                  content: {
                    ...block.content,
                    testimonials: [...block.content.testimonials, { quote: 'A new testimonial.', author: 'Client name' }],
                  },
                })
              }
            />
          </div>
          {styleEditor}
        </div>
      )
    case 'LogoCloud':
      return (
        <div className="grid gap-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Eyebrow"
              value={block.content.eyebrow ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, eyebrow: value } })}
            />
            <Field
              label="Section title"
              value={block.content.title ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, title: value } })}
            />
          </div>
          <div className="grid gap-4">
            {block.content.logos.map((logo, index) => (
              <div key={`logo-${index}`} className="grid gap-4 rounded-[18px] border border-white/10 bg-black/20 p-4 md:grid-cols-[1fr_1fr_auto]">
                <Field
                  label="Logo name"
                  value={logo.name}
                  onChange={(value) =>
                    onChange({
                      ...block,
                      content: {
                        ...block.content,
                        logos: block.content.logos.map((current, itemIndex) =>
                          itemIndex === index ? { ...current, name: value } : current,
                        ),
                      },
                    })
                  }
                />
                <div className="md:col-span-2">
                  <CloudinaryImageField
                    label="Logo image"
                    value={logo.public_id ?? ''}
                    folder={folder}
                    onChange={(value) =>
                      onChange({
                        ...block,
                        content: {
                          ...block.content,
                          logos: block.content.logos.map((current, itemIndex) =>
                            itemIndex === index ? { ...current, public_id: value } : current,
                          ),
                        },
                      })
                    }
                    previewAlt={logo.name || `Logo ${index + 1}`}
                  />
                </div>
                <div className="pt-6">
                  <MiniAction
                    label="Remove"
                    onClick={() =>
                      onChange({
                        ...block,
                        content: { ...block.content, logos: block.content.logos.filter((_, itemIndex) => itemIndex !== index) },
                      })
                    }
                  />
                </div>
              </div>
            ))}
            <MiniAction
              label="Add Logo"
              onClick={() =>
                onChange({
                  ...block,
                  content: { ...block.content, logos: [...block.content.logos, { name: 'Partner logo' }] },
                })
              }
            />
          </div>
          {styleEditor}
        </div>
      )
    case 'SplitContent':
      return (
        <div className="grid gap-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Eyebrow"
              value={block.content.eyebrow ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, eyebrow: value } })}
            />
            <Field
              label="Title"
              value={block.content.title ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, title: value } })}
            />
          </div>
          <TextArea
            label="Body"
            value={block.content.body ?? ''}
            rows={5}
            onChange={(value) => onChange({ ...block, content: { ...block.content, body: value } })}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <CloudinaryImageField
                label="Section image"
                value={block.content.image_public_id ?? ''}
                folder={folder}
                onChange={(value) => onChange({ ...block, content: { ...block.content, image_public_id: value } })}
                previewAlt={block.content.title || 'Section image'}
              />
            </div>
            <Toggle
              label="Reverse layout"
              checked={Boolean(block.content.reverse)}
              onChange={(checked) => onChange({ ...block, content: { ...block.content, reverse: checked } })}
            />
          </div>
          {styleEditor}
        </div>
      )
    case 'FAQ':
      return (
        <div className="grid gap-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Eyebrow"
              value={block.content.eyebrow ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, eyebrow: value } })}
            />
            <Field
              label="Section title"
              value={block.content.title ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, title: value } })}
            />
          </div>
          <div className="grid gap-4">
            {block.content.items.map((item, index) => (
              <div key={`faq-${index}`} className="rounded-[18px] border border-white/10 bg-black/20 p-4">
                <div className="mb-4 flex justify-end">
                  <MiniAction
                    label="Remove"
                    onClick={() =>
                      onChange({
                        ...block,
                        content: { ...block.content, items: block.content.items.filter((_, itemIndex) => itemIndex !== index) },
                      })
                    }
                  />
                </div>
                <Field
                  label="Question"
                  value={item.question}
                  onChange={(value) =>
                    onChange({
                      ...block,
                      content: {
                        ...block.content,
                        items: block.content.items.map((current, itemIndex) =>
                          itemIndex === index ? { ...current, question: value } : current,
                        ),
                      },
                    })
                  }
                />
                <div className="mt-4">
                  <TextArea
                    label="Answer"
                    value={item.answer}
                    rows={4}
                    onChange={(value) =>
                      onChange({
                        ...block,
                        content: {
                          ...block.content,
                          items: block.content.items.map((current, itemIndex) =>
                            itemIndex === index ? { ...current, answer: value } : current,
                          ),
                        },
                      })
                    }
                  />
                </div>
              </div>
            ))}
            <MiniAction
              label="Add FAQ"
              onClick={() =>
                onChange({
                  ...block,
                  content: { ...block.content, items: [...block.content.items, { question: 'New question', answer: 'Write the answer here.' }] },
                })
              }
            />
          </div>
          {styleEditor}
        </div>
      )
    case 'CTASection':
      return (
        <div className="grid gap-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Eyebrow"
              value={block.content.eyebrow ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, eyebrow: value } })}
            />
            <Field
              label="Title"
              value={block.content.title ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, title: value } })}
            />
            <Field
              label="CTA label"
              value={block.content.cta_label ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, cta_label: value } })}
            />
            <Field
              label="CTA URL"
              value={block.content.cta_url ?? ''}
              onChange={(value) => onChange({ ...block, content: { ...block.content, cta_url: value } })}
            />
          </div>
          <TextArea
            label="Description"
            value={block.content.description ?? ''}
            rows={4}
            onChange={(value) => onChange({ ...block, content: { ...block.content, description: value } })}
          />
          {styleEditor}
        </div>
      )
    default:
      return (
        <TextArea
          label="Advanced block JSON"
          value={prettyJson(block)}
          onChange={(value) => onChange(parseJson<LayoutBlock>(value, block))}
          rows={14}
        />
      )
  }
}

export function AdminPage() {
  const { showConfirm } = useUI()
  const [authUser, setAuthUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [content, setContent] = useState<AdminContentPayload | null>(null)
  const [tab, setTab] = useState<AdminTab>('entries')
  const [status, setStatus] = useState('Loading CMS...')
  const [authSigningIn, setAuthSigningIn] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savePhase, setSavePhase] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [entrySlug, setEntrySlug] = useState<'new' | string>('new')
  const [personSlug, setPersonSlug] = useState<'new' | string>('new')
  const [newsSlug, setNewsSlug] = useState<'new' | string>('new')
  const [companyForm, setCompanyForm] = useState<CompanyForm>(companyFormFromValue())
  const [coverageMapForm, setCoverageMapForm] = useState<CoverageMapForm>(coverageMapFormFromValue())
  const [logoLibraryForm, setLogoLibraryForm] = useState<LogoLibraryForm>([])
  const [personForm, setPersonForm] = useState<PersonForm>(personFormFromValue())
  const [newsForm, setNewsForm] = useState<NewsForm>(newsFormFromValue())
  const [entryDraft, setEntryDraft] = useState<PortfolioEntry>(createNewEntry())
  const [selectedPageId, setSelectedPageId] = useState<string>('')
  const [selectedBlockId, setSelectedBlockId] = useState<string>('')
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('desktop')
  const saveFeedbackTimer = useRef<number | null>(null)
  const loadRef = useRef<((selection?: { entrySlug?: string; personSlug?: string; newsSlug?: string }) => Promise<void>) | null>(null)

  useEffect(() => {
    const unsubscribe = watchAdminAuth((user) => {
      setAuthUser(user)
      setAuthReady(true)

      if (user && canAccessAdmin(user)) {
        void loadRef.current?.().catch((error) => {
          setStatus(error instanceof Error ? error.message : 'Failed to load CMS.')
        })
        return
      }

      setContent(null)
      setStatus(user ? 'This Google account is not allowed to access the CMS.' : 'Sign in with Google to access the CMS.')
    })

    return unsubscribe
  }, [])

  const load = useCallback(
    async (selection?: { entrySlug?: string; personSlug?: string; newsSlug?: string }) => {
      const payload = await getAdminContent()
      setContent(payload)
      setCompanyForm(companyFormFromPayload(payload))
      setCoverageMapForm(coverageMapFormFromValue(payload.coverage_map))
      setLogoLibraryForm([...(payload.logo_library ?? payload.company.logo_library ?? [])])

      const nextEntrySlug = selection?.entrySlug ?? entrySlug
      const nextEntry = nextEntrySlug !== 'new' ? payload.entries.find((item) => item.slug === nextEntrySlug) : undefined
      const normalizedEntry = normalizeEntrySite(nextEntry ?? createNewEntry())
      const firstPage = normalizedEntry.pages?.[0]

      setEntrySlug(nextEntry?.slug ?? 'new')
      setEntryDraft(normalizedEntry)
      setSelectedPageId(firstPage?.id ?? '')
      setSelectedBlockId(firstPage?.layout_config?.[0]?.id ?? '')

      const nextPersonSlug = selection?.personSlug ?? personSlug
      const nextPerson = nextPersonSlug !== 'new' ? payload.people.find((item) => item.slug === nextPersonSlug) : undefined
      setPersonSlug(nextPerson?.slug ?? 'new')
      setPersonForm(personFormFromValue(nextPerson))

      const nextNewsSlug = selection?.newsSlug ?? newsSlug
      const nextNews = nextNewsSlug !== 'new' ? payload.news.find((item) => item.slug === nextNewsSlug) : undefined
      setNewsSlug(nextNews?.slug ?? 'new')
      setNewsForm(newsFormFromValue(nextNews))

      setStatus('CMS ready.')
    },
    [entrySlug, newsSlug, personSlug],
  )

  loadRef.current = load

  useEffect(
    () => () => {
      if (saveFeedbackTimer.current) {
        window.clearTimeout(saveFeedbackTimer.current)
      }
    },
    [],
  )

  const entryItems = useMemo(() => content?.entries ?? [], [content])
  const personItems = useMemo(() => content?.people ?? [], [content])
  const newsItems = useMemo(() => content?.news ?? [], [content])
  const logoLibraryOptions = useMemo(() => {
    const currentLogo = (personForm.organization_logo_public_id ?? '').trim()
    const library = logoLibraryForm
      .map((item) => ({
        name: item.name.trim(),
        public_id: item.public_id.trim(),
      }))
      .filter((item) => Boolean(item.public_id))
    const combined = currentLogo && !library.some((item) => item.public_id === currentLogo)
      ? [{ name: currentLogo.split('/').pop() || 'Selected logo', public_id: currentLogo }, ...library]
      : library

    return [
      { value: '', label: 'No logo selected' },
      ...combined.map((item, index) => ({
        value: item.public_id,
        label: `${item.name || `Logo ${index + 1}`}: ${item.public_id}`,
      })),
    ]
  }, [logoLibraryForm, personForm.organization_logo_public_id])
  const selectedPage = useMemo(
    () => entryDraft.pages?.find((page) => page.id === selectedPageId) ?? entryDraft.pages?.[0] ?? null,
    [entryDraft.pages, selectedPageId],
  )
  const selectedBlock = useMemo(
    () => selectedPage?.layout_config.find((block) => block.id === selectedBlockId) ?? selectedPage?.layout_config[0] ?? null,
    [selectedBlockId, selectedPage],
  )
  const previewEntry = useMemo(() => normalizeEntrySite(entryDraft), [entryDraft])
  const previewPage = useMemo(
    () => previewEntry.pages?.find((page) => page.id === selectedPage?.id) ?? previewEntry.pages?.[0] ?? null,
    [previewEntry.pages, selectedPage?.id],
  )

  const setNormalizedEntry = (nextEntry: PortfolioEntry) => {
    const normalized = normalizeEntrySite(nextEntry)
    setEntryDraft(normalized)
    const nextPage = normalized.pages?.find((page) => page.id === selectedPageId) ?? normalized.pages?.[0]
    setSelectedPageId(nextPage?.id ?? '')
    const nextBlock = nextPage?.layout_config.find((block) => block.id === selectedBlockId) ?? nextPage?.layout_config[0]
    setSelectedBlockId(nextBlock?.id ?? '')
  }

  if (!authReady) {
    return (
      <main className="min-h-screen bg-black px-4 pb-12 pt-28 text-white sm:px-6 lg:px-10">
        <section className="mx-auto max-w-3xl rounded-[32px] border border-white/10 bg-white/4 p-8">
          <p className="text-xs tracking-[0.34em] text-white/38 uppercase">Rinz Group CMS</p>
          <h1 className="mt-4 text-3xl font-medium text-white">Checking admin access...</h1>
          <p className="mt-4 text-sm leading-7 text-white/58">Hold on a moment while we verify your Google login.</p>
        </section>
      </main>
    )
  }

  if (!authUser || !canAccessAdmin(authUser)) {
    return (
      <main className="min-h-screen bg-black px-4 pb-12 pt-28 text-white sm:px-6 lg:px-10">
        <section className="mx-auto grid max-w-3xl gap-6 rounded-[32px] border border-white/10 bg-white/4 p-8">
          <div>
            <p className="text-xs tracking-[0.34em] text-white/38 uppercase">Rinz Group CMS</p>
            <h1 className="mt-4 text-3xl font-medium text-white">Sign in with Google</h1>
            <p className="mt-4 text-sm leading-7 text-white/58">
              This CMS only opens for approved Google accounts.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <MagneticButton
              onClick={() => {
                setAuthSigningIn(true)
                void signInWithGoogle()
                  .catch((error) => {
                    setStatus(error instanceof Error ? error.message : 'Login failed.')
                  })
                  .finally(() => {
                    setAuthSigningIn(false)
                  })
              }}
              className={authSigningIn ? 'pointer-events-none opacity-60' : ''}
            >
              Continue with Google
            </MagneticButton>
          </div>
          <div className="rounded-[22px] border border-white/10 bg-black/30 px-5 py-4 text-sm text-white/62">
            {status}
          </div>
        </section>
      </main>
    )
  }

  const updateCurrentPage = (mutate: (page: SubsidiaryPage) => SubsidiaryPage) => {
    if (!selectedPage) return
    setNormalizedEntry(
      updatePageList(entryDraft, (pages) =>
        pages.map((page) => (page.id === selectedPage.id ? mutate(page) : page)),
      ),
    )
  }

  const updateSelectedBlock = (nextBlock: LayoutBlock) => {
    if (!selectedPage || !selectedBlock) return
    updateCurrentPage((page) => ({
      ...page,
      layout_config: page.layout_config.map((block) => (block.id === selectedBlock.id ? nextBlock : block)),
    }))
  }

  const run = async (task: () => Promise<void>, options?: { showSuccess?: boolean }) => {
    const showSuccess = options?.showSuccess !== false

    if (saveFeedbackTimer.current) {
      window.clearTimeout(saveFeedbackTimer.current)
      saveFeedbackTimer.current = null
    }

    if (showSuccess) {
      setSavePhase('saving')
    }

    setSaving(true)
    try {
      await task()
      if (showSuccess) {
        setSavePhase('saved')
        saveFeedbackTimer.current = window.setTimeout(() => {
          setSavePhase('idle')
          saveFeedbackTimer.current = null
        }, 1400)
      }
    } catch (error) {
      setSavePhase('idle')
      setStatus(error instanceof Error ? error.message : 'Something went wrong.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="min-h-screen bg-black px-4 pb-12 pt-28 text-white sm:px-6 lg:px-10">
      <section className="mx-auto max-w-[1800px]">
        <div className="flex flex-col gap-6 rounded-[32px] border border-white/10 bg-white/4 p-6 sm:p-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs tracking-[0.34em] text-white/38 uppercase">Rinz Group CMS</p>
              <h1 className="mt-4 text-3xl font-medium tracking-[0.08em] text-white sm:text-5xl">
                Multi-page subdomain website builder
              </h1>
              <p className="mt-4 max-w-3xl text-sm leading-7 text-white/58 sm:text-base">
                Bangun website subsidiary dari nol, pilih template kalau perlu, atur warna dan navigasi, lalu susun halaman per blok seperti page builder ringan.
              </p>
            </div>
            <div className="rounded-[22px] border border-white/10 bg-black/30 px-5 py-4 text-sm text-white/62">
              <div>{status}</div>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-white/42">
                <span>{authUser.email}</span>
                <button
                  type="button"
                  onClick={() => void signOutAdmin()}
                  className="rounded-full border border-white/10 px-3 py-1 uppercase tracking-[0.22em] text-white/70 transition-colors hover:bg-white/8"
                >
                  Sign out
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <TabButton active={tab === 'entries'} label="Sub-web builder" onClick={() => setTab('entries')} />
            <TabButton active={tab === 'company'} label="Company" onClick={() => setTab('company')} />
            <TabButton active={tab === 'coverage'} label="Coverage Map" onClick={() => setTab('coverage')} />
            <TabButton active={tab === 'logos'} label="Logos" onClick={() => setTab('logos')} />
            <TabButton active={tab === 'people'} label="People" onClick={() => setTab('people')} />
            <TabButton active={tab === 'news'} label="News" onClick={() => setTab('news')} />
          </div>
        </div>

        {tab === 'entries' ? (
          <section className="mt-8 grid gap-5 xl:grid-cols-[320px_minmax(0,0.95fr)_minmax(360px,0.95fr)]">
            <aside className="rounded-[28px] border border-white/10 bg-white/4 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs tracking-[0.24em] text-white/42 uppercase">Sites</p>
                  <p className="mt-2 text-sm text-white/56">Choose a subdomain to edit.</p>
                </div>
                <MiniAction
                  label="New Site"
                  onClick={() => {
                    const fresh = createNewEntry()
                    setEntrySlug('new')
                    setEntryDraft(fresh)
                    setSelectedPageId(fresh.pages?.[0]?.id ?? '')
                    setSelectedBlockId(fresh.pages?.[0]?.layout_config?.[0]?.id ?? '')
                  }}
                />
              </div>

              <div className="mt-5 space-y-3">
                {entryItems.map((item) => (
                  <SidebarButton
                    key={item.slug}
                    active={entrySlug === item.slug}
                    title={item.name}
                    subtitle={`${item.kind} / ${item.slug}`}
                    onClick={() => {
                      const normalized = normalizeEntrySite(item)
                      setEntrySlug(item.slug)
                      setEntryDraft(normalized)
                      setSelectedPageId(normalized.pages?.[0]?.id ?? '')
                      setSelectedBlockId(normalized.pages?.[0]?.layout_config?.[0]?.id ?? '')
                    }}
                  />
                ))}
              </div>

              {entryDraft.project_mode === 'builder' ? (
              <SectionCard
                title="Pages"
                actions={<MiniAction label="Add Page" onClick={() => setNormalizedEntry(updatePageList(entryDraft, (pages) => [...pages, createPage('New Page')]))} />}
              >
                {previewEntry.pages?.length ? (
                  previewEntry.pages.map((page) => (
                    <PageListCard
                      key={page.id}
                      page={page}
                      active={selectedPage?.id === page.id}
                      onClick={() => {
                        setSelectedPageId(page.id)
                        setSelectedBlockId(page.layout_config[0]?.id ?? '')
                      }}
                    />
                  ))
                ) : (
                  <div className="rounded-[18px] border border-dashed border-white/10 px-4 py-6 text-sm text-white/42">
                    This site has no pages yet.
                  </div>
                )}
              </SectionCard>
              ) : null}

              {entryDraft.project_mode === 'builder' ? (
              <SectionCard title="Templates">
                <div className="grid gap-3">
                  {templateOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        const seeded = createTemplateSite(option.value, entryDraft.name || 'New Subsidiary')
                        setNormalizedEntry({
                          ...seeded,
                          slug: entryDraft.slug,
                          name: entryDraft.name,
                          tagline: entryDraft.tagline,
                          description: entryDraft.description,
                          industry: entryDraft.industry,
                          kind: entryDraft.kind,
                          cloudinary_folder_path: entryDraft.cloudinary_folder_path,
                          banner_image_public_id: entryDraft.banner_image_public_id,
                          social_links: entryDraft.social_links,
                          show_on_home: entryDraft.show_on_home,
                          display_order: entryDraft.display_order,
                        })
                      }}
                      className="rounded-[18px] border border-white/10 bg-black/20 px-4 py-4 text-left transition-colors hover:bg-white/8"
                    >
                      <div className="text-sm font-medium text-white">{option.label}</div>
                      <div className="mt-2 text-xs tracking-[0.22em] text-white/40 uppercase">Apply starter</div>
                    </button>
                  ))}
                </div>
              </SectionCard>
              ) : null}
            </aside>

            <section className="space-y-5">
              <SectionCard title="Site Basics">
                <div className="grid gap-4 md:grid-cols-2">
                  <Field
                    label="Site name"
                    value={entryDraft.name}
                    onChange={(value) => setNormalizedEntry(applyEntryPatch(entryDraft, { name: value }))}
                  />
                  <Field
                    label="Subdomain slug"
                    value={entryDraft.slug}
                    onChange={(value) => setNormalizedEntry(applyEntryPatch(entryDraft, { slug: value.toLowerCase().replace(/\s+/g, '-') }))}
                    placeholder="desainkita"
                  />
                  <Field
                    label="Tagline"
                    value={entryDraft.tagline}
                    onChange={(value) => setNormalizedEntry(applyEntryPatch(entryDraft, { tagline: value }))}
                  />
                  <Field
                    label="Industry"
                    value={entryDraft.industry}
                    onChange={(value) => setNormalizedEntry(applyEntryPatch(entryDraft, { industry: value }))}
                  />
                  <SelectField
                    label="Kind"
                    value={entryDraft.kind}
                    onChange={(value) => setNormalizedEntry(applyEntryPatch(entryDraft, { kind: value as 'business' | 'partner' }))}
                    options={[
                      { value: 'business', label: 'Business unit' },
                      { value: 'partner', label: 'Partner' },
                    ]}
                  />
                  <Field
                    label="Display order"
                    value={entryDraft.display_order ?? 0}
                    onChange={(value) => setNormalizedEntry(applyEntryPatch(entryDraft, { display_order: Number(value) || 0 }))}
                    type="number"
                  />
                  <div className="md:col-span-2">
                    <CloudinaryImageField
                      label="Card banner image"
                      value={entryDraft.banner_image_public_id ?? ''}
                      folder={entryDraft.cloudinary_folder_path ? `${entryDraft.cloudinary_folder_path}/banner` : 'rinzgroup/banners'}
                      onChange={(value) => setNormalizedEntry(applyEntryPatch(entryDraft, { banner_image_public_id: value }))}
                      previewAlt={`${entryDraft.name || 'Business'} banner`}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <CloudinaryImageField
                      label="Logo image (For Partner Cloud)"
                      value={entryDraft.logo_image_public_id ?? ''}
                      folder={entryDraft.cloudinary_folder_path ? `${entryDraft.cloudinary_folder_path}/logo` : 'rinzgroup/logos'}
                      onChange={(value) => setNormalizedEntry(applyEntryPatch(entryDraft, { logo_image_public_id: value }))}
                      previewAlt={`${entryDraft.name || 'Business'} logo`}
                    />
                  </div>
                  <SelectField
                    label="Project mode"
                    value={entryDraft.project_mode ?? 'builder'}
                    onChange={(value) =>
                      setNormalizedEntry(
                        applyEntryPatch(entryDraft, {
                          project_mode: value as 'builder' | 'external',
                        }),
                      )
                    }
                    options={[
                      { value: 'builder', label: 'Build inside CMS' },
                      { value: 'external', label: 'Link only / external project' },
                    ]}
                  />
                  <div className="md:col-span-2">
                    <TextArea
                      label="Description"
                      value={entryDraft.description}
                      onChange={(value) => setNormalizedEntry(applyEntryPatch(entryDraft, { description: value }))}
                      rows={4}
                    />
                  </div>
                </div>
                <Toggle
                  label="Show this site on Rinz Group home"
                  checked={Boolean(entryDraft.show_on_home)}
                  onChange={(checked) => setNormalizedEntry(applyEntryPatch(entryDraft, { show_on_home: checked }))}
                />
              </SectionCard>

              {entryDraft.project_mode === 'external' ? (
                <SectionCard title="External Project Link">
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field
                      label="Project URL"
                      value={entryDraft.external_url ?? ''}
                      onChange={(value) => setNormalizedEntry(applyEntryPatch(entryDraft, { external_url: value }))}
                      placeholder="https://project-domain.com"
                    />
                    <Field
                      label="CTA label"
                      value={entryDraft.external_cta_label ?? 'Visit project'}
                      onChange={(value) =>
                        setNormalizedEntry(applyEntryPatch(entryDraft, { external_cta_label: value }))
                      }
                    />
                    <SelectField
                      label="Link behavior"
                      value={entryDraft.external_link_behavior ?? 'subdomain-alias'}
                      onChange={(value) =>
                        setNormalizedEntry(
                          applyEntryPatch(entryDraft, {
                            external_link_behavior: value as 'direct' | 'subdomain-alias',
                          }),
                        )
                      }
                      options={[
                        { value: 'subdomain-alias', label: 'Use subdomain as alias/redirect' },
                        { value: 'direct', label: 'Card opens project URL directly' },
                      ]}
                    />
                    <div className="rounded-[18px] border border-white/10 bg-black/20 px-4 py-4 text-sm leading-7 text-white/58">
                      Gunakan mode ini untuk website yang dibangun di platform lain. Jika memilih
                      ` subdomain alias `, card tetap tampil sebagai bagian dari ekosistem Rinz Group
                      dan subdomain `slug.rinzgroup.com` akan redirect ke project eksternal Anda.
                    </div>
                  </div>
                </SectionCard>
              ) : null}

              {entryDraft.project_mode === 'builder' ? (
              <SectionCard title="Theme & Branding">
                <div className="grid gap-4 md:grid-cols-2">
                  <Field
                    label="Brand name"
                    value={previewEntry.site_settings?.brand_name ?? ''}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        site_settings: { ...(previewEntry.site_settings ?? createDefaultSiteSettings(entryDraft.name)), brand_name: value },
                      }))
                    }
                  />
                  <SelectField
                    label="Mode"
                    value={previewEntry.site_settings?.mode ?? 'dark'}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        site_settings: { ...(previewEntry.site_settings ?? createDefaultSiteSettings(entryDraft.name)), mode: value as 'dark' | 'light' },
                      }))
                    }
                    options={[
                      { value: 'dark', label: 'Dark' },
                      { value: 'light', label: 'Light' },
                    ]}
                  />
                  <Field
                    label="Primary color"
                    value={previewEntry.site_settings?.primary_color ?? '#ffffff'}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        site_settings: { ...(previewEntry.site_settings ?? createDefaultSiteSettings(entryDraft.name)), primary_color: value },
                      }))
                    }
                  />
                  <Field
                    label="Secondary color"
                    value={previewEntry.site_settings?.secondary_color ?? '#1f1f1f'}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        site_settings: { ...(previewEntry.site_settings ?? createDefaultSiteSettings(entryDraft.name)), secondary_color: value },
                      }))
                    }
                  />
                  <Field
                    label="Background color"
                    value={previewEntry.site_settings?.background_color ?? '#000000'}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        site_settings: { ...(previewEntry.site_settings ?? createDefaultSiteSettings(entryDraft.name)), background_color: value },
                      }))
                    }
                  />
                  <Field
                    label="Text color"
                    value={previewEntry.site_settings?.text_color ?? '#ffffff'}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        site_settings: { ...(previewEntry.site_settings ?? createDefaultSiteSettings(entryDraft.name)), text_color: value },
                      }))
                    }
                  />
                  <Field
                    label="Muted text color"
                    value={previewEntry.site_settings?.muted_text_color ?? 'rgba(255,255,255,0.65)'}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        site_settings: { ...(previewEntry.site_settings ?? createDefaultSiteSettings(entryDraft.name)), muted_text_color: value },
                      }))
                    }
                  />
                  <Field
                    label="Site radius"
                    value={previewEntry.site_settings?.site_radius ?? '28px'}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        site_settings: { ...(previewEntry.site_settings ?? createDefaultSiteSettings(entryDraft.name)), site_radius: value },
                      }))
                    }
                  />
                  <Field
                    label="Heading font"
                    value={previewEntry.site_settings?.font_heading ?? '"Space Grotesk", sans-serif'}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        site_settings: { ...(previewEntry.site_settings ?? createDefaultSiteSettings(entryDraft.name)), font_heading: value },
                      }))
                    }
                  />
                  <Field
                    label="Body font"
                    value={previewEntry.site_settings?.font_body ?? '"Inter", sans-serif'}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        site_settings: { ...(previewEntry.site_settings ?? createDefaultSiteSettings(entryDraft.name)), font_body: value },
                      }))
                    }
                  />
                  <SelectField
                    label="Surface style"
                    value={previewEntry.site_settings?.surface_style ?? 'glass'}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        site_settings: { ...(previewEntry.site_settings ?? createDefaultSiteSettings(entryDraft.name)), surface_style: value as SubsidiarySiteSettings['surface_style'] },
                      }))
                    }
                    options={[
                      { value: 'glass', label: 'Glass' },
                      { value: 'solid', label: 'Solid' },
                      { value: 'outline', label: 'Outline' },
                    ]}
                  />
                  <SelectField
                    label="Spacing scale"
                    value={previewEntry.site_settings?.spacing_scale ?? 'balanced'}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        site_settings: { ...(previewEntry.site_settings ?? createDefaultSiteSettings(entryDraft.name)), spacing_scale: value as SubsidiarySiteSettings['spacing_scale'] },
                      }))
                    }
                    options={[
                      { value: 'compact', label: 'Compact' },
                      { value: 'balanced', label: 'Balanced' },
                      { value: 'airy', label: 'Airy' },
                    ]}
                  />
                  <SelectField
                    label="Animation preset"
                    value={previewEntry.site_settings?.animation_preset ?? 'smooth'}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        site_settings: { ...(previewEntry.site_settings ?? createDefaultSiteSettings(entryDraft.name)), animation_preset: value as SubsidiarySiteSettings['animation_preset'] },
                      }))
                    }
                    options={[
                      { value: 'smooth', label: 'Smooth' },
                      { value: 'soft-fade', label: 'Soft Fade' },
                      { value: 'slide-elevation', label: 'Slide Elevation' },
                    ]}
                  />
                </div>
              </SectionCard>
              ) : null}

              {entryDraft.project_mode === 'builder' ? (
              <SectionCard title="Navigation">
                <div className="grid gap-4 md:grid-cols-2">
                  <SelectField
                    label="Navigation style"
                    value={previewEntry.nav_config?.style ?? 'floating'}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        nav_config: { ...(previewEntry.nav_config ?? createDefaultNavConfig()), style: value as SubsidiaryNavConfig['style'] },
                      }))
                    }
                    options={[
                      { value: 'topbar', label: 'Topbar' },
                      { value: 'floating', label: 'Floating' },
                      { value: 'sidebar', label: 'Sidebar' },
                    ]}
                  />
                  <SelectField
                    label="Transition preset"
                    value={previewEntry.nav_config?.transition_preset ?? 'smooth'}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        nav_config: { ...(previewEntry.nav_config ?? createDefaultNavConfig()), transition_preset: value as SubsidiaryNavConfig['transition_preset'] },
                      }))
                    }
                    options={[
                      { value: 'smooth', label: 'Smooth' },
                      { value: 'soft-fade', label: 'Soft Fade' },
                      { value: 'slide-elevation', label: 'Slide Elevation' },
                    ]}
                  />
                  <Field
                    label="CTA label"
                    value={previewEntry.nav_config?.cta_label ?? ''}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        nav_config: { ...(previewEntry.nav_config ?? createDefaultNavConfig()), cta_label: value },
                      }))
                    }
                  />
                  <Field
                    label="CTA URL"
                    value={previewEntry.nav_config?.cta_url ?? ''}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        nav_config: { ...(previewEntry.nav_config ?? createDefaultNavConfig()), cta_url: value },
                      }))
                    }
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <Toggle
                    label="Sticky navigation"
                    checked={Boolean(previewEntry.nav_config?.sticky)}
                    onChange={(checked) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        nav_config: { ...(previewEntry.nav_config ?? createDefaultNavConfig()), sticky: checked },
                      }))
                    }
                  />
                  <Toggle
                    label="Show navigation CTA"
                    checked={Boolean(previewEntry.nav_config?.show_cta)}
                    onChange={(checked) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        nav_config: { ...(previewEntry.nav_config ?? createDefaultNavConfig()), show_cta: checked },
                      }))
                    }
                  />
                </div>
              </SectionCard>
              ) : null}

              {entryDraft.project_mode === 'builder' ? (
              <SectionCard title="Footer">
                <div className="grid gap-4 md:grid-cols-2">
                  <SelectField
                    label="Footer style"
                    value={previewEntry.footer_config?.style ?? 'simple'}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        footer_config: { ...(previewEntry.footer_config ?? createDefaultFooterConfig(entryDraft.name || 'New Subsidiary')), style: value as SubsidiaryFooterConfig['style'] },
                      }))
                    }
                    options={[
                      { value: 'simple', label: 'Simple' },
                      { value: 'stacked', label: 'Stacked' },
                      { value: 'editorial', label: 'Editorial' },
                    ]}
                  />
                  <Field
                    label="Footer tagline"
                    value={previewEntry.footer_config?.tagline ?? ''}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        footer_config: { ...(previewEntry.footer_config ?? createDefaultFooterConfig(entryDraft.name || 'New Subsidiary')), tagline: value },
                      }))
                    }
                  />
                  <Field
                    label="Copyright"
                    value={previewEntry.footer_config?.copyright ?? ''}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        footer_config: { ...(previewEntry.footer_config ?? createDefaultFooterConfig(entryDraft.name || 'New Subsidiary')), copyright: value },
                      }))
                    }
                  />
                  <Field
                    label="Footer CTA label"
                    value={previewEntry.footer_config?.cta_label ?? ''}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        footer_config: { ...(previewEntry.footer_config ?? createDefaultFooterConfig(entryDraft.name || 'New Subsidiary')), cta_label: value },
                      }))
                    }
                  />
                  <Field
                    label="Footer CTA URL"
                    value={previewEntry.footer_config?.cta_url ?? ''}
                    onChange={(value) =>
                      setNormalizedEntry(applyEntryPatch(entryDraft, {
                        footer_config: { ...(previewEntry.footer_config ?? createDefaultFooterConfig(entryDraft.name || 'New Subsidiary')), cta_url: value },
                      }))
                    }
                  />
                </div>
                <Toggle
                  label="Show social links in footer"
                  checked={Boolean(previewEntry.footer_config?.show_socials)}
                  onChange={(checked) =>
                    setNormalizedEntry(applyEntryPatch(entryDraft, {
                      footer_config: { ...(previewEntry.footer_config ?? createDefaultFooterConfig(entryDraft.name || 'New Subsidiary')), show_socials: checked },
                    }))
                  }
                />
              </SectionCard>
              ) : null}
              {entryDraft.project_mode === 'builder' ? (
              <SectionCard
                title={selectedPage ? `Page: ${selectedPage.title || 'Untitled page'}` : 'Page'}
                actions={
                  selectedPage ? (
                    <div className="flex flex-wrap gap-2">
                      <MiniAction
                        label="Move Up"
                        onClick={() =>
                          setNormalizedEntry(
                            updatePageList(entryDraft, (pages) => {
                              const index = pages.findIndex((page) => page.id === selectedPage.id)
                              if (index <= 0) return pages
                              const next = [...pages]
                              const [picked] = next.splice(index, 1)
                              next.splice(index - 1, 0, picked)
                              return next
                            }),
                          )
                        }
                      />
                      <MiniAction
                        label="Move Down"
                        onClick={() =>
                          setNormalizedEntry(
                            updatePageList(entryDraft, (pages) => {
                              const index = pages.findIndex((page) => page.id === selectedPage.id)
                              if (index === -1 || index >= pages.length - 1) return pages
                              const next = [...pages]
                              const [picked] = next.splice(index, 1)
                              next.splice(index + 1, 0, picked)
                              return next
                            }),
                          )
                        }
                      />
                      <MiniAction
                        label="Delete Page"
                        onClick={() => {
                          if (!selectedPage) return
                          setNormalizedEntry(
                            updatePageList(entryDraft, (pages) => pages.filter((page) => page.id !== selectedPage.id)),
                          )
                        }}
                      />
                    </div>
                  ) : null
                }
              >
                {selectedPage ? (
                  <>
                    <div className="grid gap-4 md:grid-cols-2">
                      <Field
                        label="Page title"
                        value={selectedPage.title}
                        onChange={(value) =>
                          updateCurrentPage((page) => ({
                            ...page,
                            title: value,
                            seo: { ...page.seo, title: page.seo.title || value },
                          }))
                        }
                      />
                      <Field
                        label="Page slug"
                        value={selectedPage.slug}
                        onChange={(value) =>
                          updateCurrentPage((page) => ({
                            ...page,
                            slug: value.toLowerCase().replace(/\s+/g, '-'),
                          }))
                        }
                      />
                      <Field
                        label="SEO title"
                        value={selectedPage.seo.title}
                        onChange={(value) =>
                          updateCurrentPage((page) => ({
                            ...page,
                            seo: { ...page.seo, title: value },
                          }))
                        }
                      />
                      <Field
                        label="SEO description"
                        value={selectedPage.seo.description}
                        onChange={(value) =>
                          updateCurrentPage((page) => ({
                            ...page,
                            seo: { ...page.seo, description: value },
                          }))
                        }
                      />
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <Toggle
                        label="Show page in navigation"
                        checked={selectedPage.show_in_nav}
                        onChange={(checked) => updateCurrentPage((page) => ({ ...page, show_in_nav: checked }))}
                      />
                      <Toggle
                        label="Use as home page"
                        checked={selectedPage.is_home}
                        onChange={(checked) =>
                          setNormalizedEntry(
                            updatePageList(entryDraft, (pages) =>
                              pages.map((page) => ({
                                ...page,
                                is_home: page.id === selectedPage.id ? checked : checked ? false : page.is_home,
                              })),
                            ),
                          )
                        }
                      />
                    </div>
                  </>
                ) : (
                  <div className="rounded-[18px] border border-dashed border-white/10 px-4 py-6 text-sm text-white/42">
                    Create a page to start building.
                  </div>
                )}
              </SectionCard>
              ) : null}

              {entryDraft.project_mode === 'builder' ? (
              <SectionCard
                title="Blocks"
                actions={
                  selectedPage ? (
                    <div className="flex flex-wrap gap-2">
                      <MiniAction
                        label="Duplicate"
                        onClick={() => {
                          if (!selectedPage || !selectedBlock) return
                          updateCurrentPage((page) => ({
                            ...page,
                            layout_config: page.layout_config.flatMap((block) =>
                              block.id === selectedBlock.id ? [block, cloneValue({ ...block, id: `${block.id ?? block.type}-${Date.now()}` })] : [block],
                            ),
                          }))
                        }}
                      />
                      <MiniAction
                        label="Move Up"
                        onClick={() => {
                          if (!selectedPage || !selectedBlock) return
                          updateCurrentPage((page) => {
                            const index = page.layout_config.findIndex((block) => block.id === selectedBlock.id)
                            if (index <= 0) return page
                            const next = [...page.layout_config]
                            const [picked] = next.splice(index, 1)
                            next.splice(index - 1, 0, picked)
                            return { ...page, layout_config: next }
                          })
                        }}
                      />
                      <MiniAction
                        label="Move Down"
                        onClick={() => {
                          if (!selectedPage || !selectedBlock) return
                          updateCurrentPage((page) => {
                            const index = page.layout_config.findIndex((block) => block.id === selectedBlock.id)
                            if (index === -1 || index >= page.layout_config.length - 1) return page
                            const next = [...page.layout_config]
                            const [picked] = next.splice(index, 1)
                            next.splice(index + 1, 0, picked)
                            return { ...page, layout_config: next }
                          })
                        }}
                      />
                      <MiniAction
                        label="Delete"
                        onClick={() => {
                          if (!selectedPage || !selectedBlock) return
                          updateCurrentPage((page) => ({
                            ...page,
                            layout_config: page.layout_config.filter((block) => block.id !== selectedBlock.id),
                          }))
                        }}
                      />
                    </div>
                  ) : null
                }
              >
                {selectedPage ? (
                  <>
                    <div className="grid gap-3 md:grid-cols-2">
                      {blockLibrary.map((item) => (
                        <BlockCatalogButton
                          key={item.type}
                          item={item}
                          onClick={() => {
                            const newBlock = createEmptyBlock(item.type)
                            updateCurrentPage((page) => ({
                              ...page,
                              layout_config: [...page.layout_config, newBlock],
                            }))
                            setSelectedBlockId(newBlock.id ?? '')
                          }}
                        />
                      ))}
                    </div>

                    <div className="grid gap-4">
                      {selectedPage.layout_config.length ? (
                        selectedPage.layout_config.map((block, index) => (
                          <button
                            key={block.id ?? `${block.type}-${index}`}
                            type="button"
                            onClick={() => setSelectedBlockId(block.id ?? '')}
                            className={`w-full rounded-[18px] border px-4 py-4 text-left transition-colors ${
                              selectedBlock?.id === block.id
                                ? 'border-white bg-white text-black'
                                : 'border-white/10 bg-black/20 text-white hover:bg-white/8'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-medium">{toTitleCase(block.type)}</span>
                              <span className={`text-[10px] tracking-[0.22em] uppercase ${selectedBlock?.id === block.id ? 'text-black/55' : 'text-white/40'}`}>
                                Block {String(index + 1).padStart(2, '0')}
                              </span>
                            </div>
                          </button>
                        ))
                      ) : (
                        <div className="rounded-[18px] border border-dashed border-white/10 px-4 py-6 text-sm text-white/42">
                          No blocks on this page yet.
                        </div>
                      )}
                    </div>

                    {selectedBlock ? (
                      <div className="rounded-[22px] border border-white/10 bg-black/24 p-5">
                        <div className="mb-5 text-xs tracking-[0.24em] text-white/42 uppercase">
                          Editing {toTitleCase(selectedBlock.type)}
                        </div>
                        {renderBlockEditor(selectedBlock, updateSelectedBlock, entryDraft.cloudinary_folder_path || 'rinzgroup')}
                      </div>
                    ) : null}
                  </>
                ) : (
                  <div className="rounded-[18px] border border-dashed border-white/10 px-4 py-6 text-sm text-white/42">
                    Select or create a page first.
                  </div>
                )}
              </SectionCard>
              ) : null}

              <details className="rounded-[24px] border border-white/10 bg-white/4 p-5">
                <summary className="cursor-pointer text-xs tracking-[0.24em] text-white/42 uppercase">
                  Advanced JSON fallback
                </summary>
                <div className="mt-5 grid gap-5">
                  <TextArea
                    label="Site entry JSON"
                    value={prettyJson(entryDraft)}
                    rows={18}
                    onChange={(value) => setNormalizedEntry(parseJson<PortfolioEntry>(value, entryDraft))}
                  />
                </div>
              </details>

              <div className="flex flex-wrap gap-3">
                <MagneticButton
                  icon={savePhase === 'saving' ? <SpinnerGlyph /> : savePhase === 'saved' ? <CheckGlyph /> : null}
                  onClick={() =>
                    void run(async () => {
                      const payload = normalizeEntrySite(entryDraft)
                      const saved =
                        entrySlug === 'new'
                          ? await createEntry(payload)
                          : await updateEntry(entrySlug, payload)
                      await load({ entrySlug: saved.slug })
                      setStatus('Subdomain website saved.')
                    })
                  }
                  className={saving ? 'pointer-events-none opacity-60' : ''}
                >
                  Save site
                </MagneticButton>
                {entrySlug !== 'new' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!await showConfirm('Delete this site?', 'Delete Confirmation')) return
                      await deleteEntry(entrySlug)
                      await load({ entrySlug: 'new' })
                      setStatus('Site deleted.')
                    }}
                    className="rounded-full border border-white/12 bg-white/4 px-5 py-3 text-xs tracking-[0.28em] text-white/72 uppercase transition-colors hover:bg-white/8"
                  >
                    Delete site
                  </button>
                ) : null}
              </div>
            </section>

            <aside className="rounded-[28px] border border-white/10 bg-white/4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs tracking-[0.24em] text-white/42 uppercase">Live preview</p>
                  <p className="mt-2 text-sm text-white/56">
                    See the page exactly as the renderer will output it.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {previewDevices.map((device) => (
                    <button
                      key={device}
                      type="button"
                      onClick={() => setPreviewDevice(device)}
                      className={`rounded-full border px-3 py-2 text-[10px] tracking-[0.24em] uppercase transition-colors ${
                        previewDevice === device
                          ? 'border-white bg-white text-black'
                          : 'border-white/12 bg-white/4 text-white/72 hover:bg-white/8'
                      }`}
                    >
                      {device}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 rounded-[24px] border border-white/10 bg-black/30 p-3">
                <div className="mb-3 flex items-center justify-between px-2">
                  <span className="text-[10px] tracking-[0.28em] text-white/38 uppercase">
                    {(previewEntry.slug || 'preview').trim() || 'preview'}.rinzgroup.com
                  </span>
                  <span className="text-[10px] tracking-[0.28em] text-white/38 uppercase">
                    {previewPage?.title ?? 'No page'}
                  </span>
                </div>

                {entryDraft.project_mode === 'external' ? (
                  <div className="rounded-[22px] border border-white/10 bg-black/30 px-4 py-10 text-center">
                    <p className="text-xs tracking-[0.28em] text-white/40 uppercase">External project mode</p>
                    <h3 className="mt-4 text-2xl font-medium text-white">{entryDraft.name || 'Untitled project'}</h3>
                    <p className="mt-4 text-sm leading-7 text-white/58">
                      {entryDraft.external_link_behavior === 'direct'
                        ? 'Home cards will open the project URL directly.'
                        : 'This subdomain will act as an alias and redirect to the project URL.'}
                    </p>
                    <p className="mt-4 break-all text-sm text-white/72">{entryDraft.external_url || 'No external URL set yet.'}</p>
                  </div>
                ) : previewEntry.pages?.length ? (
                  <>
                    <div className="mb-3 flex flex-wrap gap-2 px-2">
                      {previewEntry.pages.map((page) => (
                        <button
                          key={page.id}
                          type="button"
                          onClick={() => {
                            setSelectedPageId(page.id)
                            setSelectedBlockId(page.layout_config[0]?.id ?? '')
                          }}
                          className={`rounded-full border px-3 py-2 text-[10px] tracking-[0.24em] uppercase transition-colors ${
                            previewPage?.id === page.id
                              ? 'border-white bg-white text-black'
                              : 'border-white/12 bg-white/4 text-white/72 hover:bg-white/8'
                          }`}
                        >
                          {page.title}
                        </button>
                      ))}
                    </div>
                    <div className="max-h-[78vh] overflow-auto rounded-[22px] border border-white/10 bg-black">
                      <div className={`origin-top p-2 ${deviceFrameClassName[previewDevice]}`}>
                        {previewPage ? <PageBuilder entry={previewEntry} page={previewPage} /> : null}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="rounded-[22px] border border-dashed border-white/10 px-4 py-12 text-center text-sm text-white/42">
                    Add the first page to preview this site.
                  </div>
                )}
              </div>
            </aside>
          </section>
        ) : null}

        {tab === 'company' ? (
          <section className="mt-8">
            <div className="rounded-[28px] border border-white/10 bg-white/4 p-6 sm:p-8">
              <div className="grid gap-5">
                <div className="grid gap-5 md:grid-cols-2">
                  <Field label="Company name" value={companyForm.name} onChange={(value) => setCompanyForm((current) => ({ ...current, name: value }))} />
                  <Field label="Label" value={companyForm.label} onChange={(value) => setCompanyForm((current) => ({ ...current, label: value }))} />
                  <Field label="Headline" value={companyForm.headline} onChange={(value) => setCompanyForm((current) => ({ ...current, headline: value }))} />
                  <Field label="Description" value={companyForm.description} onChange={(value) => setCompanyForm((current) => ({ ...current, description: value }))} />
                </div>
                <TextArea label="Story" value={companyForm.story} onChange={(value) => setCompanyForm((current) => ({ ...current, story: value }))} rows={5} />
                <div className="grid gap-5 md:grid-cols-2">
                  <TextArea label="Mission" value={companyForm.mission} onChange={(value) => setCompanyForm((current) => ({ ...current, mission: value }))} rows={4} />
                  <TextArea label="Vision" value={companyForm.vision} onChange={(value) => setCompanyForm((current) => ({ ...current, vision: value }))} rows={4} />
                </div>
                <TextArea label="Pillars" value={companyForm.pillarsText} onChange={(value) => setCompanyForm((current) => ({ ...current, pillarsText: value }))} rows={6} placeholder="One pillar per line" />
                <TextArea label="Stats JSON" value={companyForm.statsText} onChange={(value) => setCompanyForm((current) => ({ ...current, statsText: value }))} rows={8} placeholder='[{"label":"Subsidiaries","value":"08"}]' />
                <div className="rounded-[22px] border border-white/10 bg-black/20 px-5 py-4 text-sm leading-6 text-white/62">
                  Coverage map sekarang ada di tab <span className="text-white">Coverage Map</span>, supaya lebih gampang dicari dan diedit.
                </div>
                <div className="flex flex-wrap gap-3">
                  <MagneticButton
                    icon={savePhase === 'saving' ? <SpinnerGlyph /> : savePhase === 'saved' ? <CheckGlyph /> : null}
                    onClick={() =>
                      void run(async () => {
                        await updateCompany(companyPayload(companyForm, coverageMapForm))
                        await load()
                        setStatus('Company profile updated.')
                      })
                    }
                    className={saving ? 'pointer-events-none opacity-60' : ''}
                  >
                    Save company
                  </MagneticButton>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {tab === 'coverage' ? (
          <section className="mt-8">
            <div className="rounded-[28px] border border-white/10 bg-white/4 p-6 sm:p-8">
              <div className="grid gap-5">
                <SectionCard
                  title="Coverage map"
                  actions={
                    <MiniAction
                      label="Add Province"
                      onClick={() =>
                        setCoverageMapForm((current) => ({
                          ...current,
                          provinces: [...current.provinces, createCoverageProvinceForm()],
                        }))
                      }
                    />
                  }
                >
                  <div className="grid gap-5 md:grid-cols-2">
                    <Field
                      label="Map title"
                      value={coverageMapForm.title}
                      onChange={(value) => setCoverageMapForm((current) => ({ ...current, title: value }))}
                    />
                    <Field
                      label="Map description"
                      value={coverageMapForm.description}
                      onChange={(value) => setCoverageMapForm((current) => ({ ...current, description: value }))}
                    />
                  </div>
                  <div className="grid gap-4">
                    {coverageMapForm.provinces.map((province, index) => (
                      <div key={`${province.province_code}-${index}`} className="rounded-[22px] border border-white/10 bg-black/20 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-[10px] tracking-[0.24em] text-white/42 uppercase">
                            Province {String(index + 1).padStart(2, '0')}
                          </p>
                          <MiniAction
                            label="Remove"
                            onClick={() =>
                              setCoverageMapForm((current) => ({
                                ...current,
                                provinces: current.provinces.filter((_, provinceIndex) => provinceIndex !== index),
                              }))
                            }
                          />
                        </div>
                        <div className="mt-4 grid gap-4 md:grid-cols-3">
                          <SelectField
                            label="Province code"
                            value={province.province_code}
                            onChange={(value) =>
                              setCoverageMapForm((current) => ({
                                ...current,
                                provinces: current.provinces.map((item, provinceIndex) =>
                                  provinceIndex === index ? { ...item, province_code: value.toUpperCase() } : item,
                                ),
                              }))
                            }
                            options={SVG_PROVINCE_CODE_OPTIONS.map((value) => ({ value, label: value }))}
                          />
                          <Field
                            label="Province name"
                            value={province.province_name}
                            onChange={(value) =>
                              setCoverageMapForm((current) => ({
                                ...current,
                                provinces: current.provinces.map((item, provinceIndex) =>
                                  provinceIndex === index ? { ...item, province_name: value } : item,
                                ),
                              }))
                            }
                          />
                          <SelectField
                            label="Status"
                            value={province.status}
                            onChange={(value) =>
                              setCoverageMapForm((current) => ({
                                ...current,
                                provinces: current.provinces.map((item, provinceIndex) =>
                                  provinceIndex === index ? { ...item, status: value as CoverageProvinceStatus } : item,
                                ),
                              }))
                            }
                            options={COVERAGE_STATUS_OPTIONS}
                          />
                        </div>
                        <div className="mt-4">
                          <TextArea
                            label="Cities / regencies"
                            value={province.citiesText}
                            onChange={(value) =>
                              setCoverageMapForm((current) => ({
                                ...current,
                                provinces: current.provinces.map((item, provinceIndex) =>
                                  provinceIndex === index ? { ...item, citiesText: value } : item,
                                ),
                              }))
                            }
                            rows={5}
                            placeholder="One city or regency per line"
                          />
                        </div>
                      </div>
                    ))}
                    {coverageMapForm.provinces.length === 0 ? (
                      <div className="rounded-[22px] border border-dashed border-white/10 px-4 py-8 text-sm text-white/48">
                        No provinces yet. Add the first province to build the coverage dashboard.
                      </div>
                    ) : null}
                  </div>
                  <details className="rounded-[22px] border border-white/10 bg-black/20 p-4">
                    <summary className="cursor-pointer text-[11px] tracking-[0.24em] text-white/52 uppercase">
                      Advanced raw JSON preview
                    </summary>
                    <div className="mt-4">
                      <TextArea
                        label="Coverage map JSON"
                        value={coverageMapPreview(coverageMapForm)}
                        onChange={() => {}}
                        rows={14}
                        placeholder=""
                        readOnly
                      />
                    </div>
                  </details>
                </SectionCard>
                <div className="flex flex-wrap gap-3">
                  <MagneticButton
                    icon={savePhase === 'saving' ? <SpinnerGlyph /> : savePhase === 'saved' ? <CheckGlyph /> : null}
                    onClick={() =>
                      void run(async () => {
                        const coverageErrors = validateCoverageMapForm(coverageMapForm)
                        if (coverageErrors.length > 0) {
                          throw new Error(coverageErrors[0])
                        }
                        await updateCompany(companyPayload(companyForm, coverageMapForm))
                        await load()
                        setStatus('Company profile updated.')
                      })
                    }
                    className={saving ? 'pointer-events-none opacity-60' : ''}
                  >
                    Save coverage map
                  </MagneticButton>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {tab === 'logos' ? (
          <section className="mt-8">
            <div className="rounded-[28px] border border-white/10 bg-white/4 p-6 sm:p-8">
              <div className="grid gap-5">
                <div className="rounded-[22px] border border-white/10 bg-black/20 px-5 py-4 text-sm leading-6 text-white/62">
                  Upload logos here first, give them a company name, then save the library. After that, the Organization logo field in People will pick them up.
                </div>
                <LogoLibraryField
                  label="Logo library"
                  items={logoLibraryForm}
                  folder="rinzgroup/logos"
                  onChange={(items) => setLogoLibraryForm(items)}
                />
                <div className="flex flex-wrap gap-3">
                  <MagneticButton
                    icon={savePhase === 'saving' ? <SpinnerGlyph /> : savePhase === 'saved' ? <CheckGlyph /> : null}
                    onClick={() =>
                      void run(async () => {
                        await updateLogoLibrary(logoLibraryForm)
                        await load()
                        setStatus('Logo library updated.')
                      })
                    }
                    className={saving ? 'pointer-events-none opacity-60' : ''}
                  >
                    Save logos
                  </MagneticButton>
                  <div className="rounded-full border border-white/10 bg-white/4 px-4 py-2 text-xs tracking-[0.18em] text-white/48 uppercase">
                    {logoLibraryForm.length} logos in library
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {tab === 'people' ? (
          <section className="mt-8 grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
            <aside className="rounded-[28px] border border-white/10 bg-white/4 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs tracking-[0.24em] text-white/42 uppercase">Leadership</p>
                  <p className="mt-2 text-sm text-white/56">Manage key profiles.</p>
                </div>
                <MiniAction
                  label="New Person"
                  onClick={() => {
                    setPersonSlug('new')
                    setPersonForm(personFormFromValue())
                  }}
                />
              </div>
              <div className="mt-5 space-y-3">
                {personItems.map((item) => (
                  <SidebarButton
                    key={item.slug}
                    active={personSlug === item.slug}
                    title={item.name}
                    subtitle={item.role}
                    onClick={() => {
                      setPersonSlug(item.slug)
                      setPersonForm(personFormFromValue(item))
                    }}
                  />
                ))}
              </div>
            </aside>

            <div className="rounded-[28px] border border-white/10 bg-white/4 p-6 sm:p-8">
              <div className="grid gap-5">
                <div className="grid gap-5 md:grid-cols-2">
                  <Field label="Slug" value={personForm.slug} onChange={(value) => setPersonForm((current) => ({ ...current, slug: value }))} />
                  <Field label="Name" value={personForm.name} onChange={(value) => setPersonForm((current) => ({ ...current, name: value }))} />
                  <Field label="Role" value={personForm.role} onChange={(value) => setPersonForm((current) => ({ ...current, role: value }))} />
                  <Field label="Display order" value={personForm.display_order ?? 0} onChange={(value) => setPersonForm((current) => ({ ...current, display_order: Number(value) || 0 }))} type="number" />
                  <div className="md:col-span-2">
                    <CloudinaryImageField
                      label="Profile image"
                      value={personForm.cloudinary_public_id}
                      folder={personForm.slug ? `rinzgroup/people/${personForm.slug}` : 'rinzgroup/people'}
                      onChange={(value) => setPersonForm((current) => ({ ...current, cloudinary_public_id: value }))}
                      previewAlt={personForm.name || 'Person image'}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <SelectField
                      label="Organization logo"
                      value={personForm.organization_logo_public_id ?? ''}
                      onChange={(value) => setPersonForm((current) => ({ ...current, organization_logo_public_id: value }))}
                      options={logoLibraryOptions}
                    />
                    <p className="mt-2 text-xs leading-6 text-white/45">
                      Upload logos in the Logos tab, then pick one here. Leave empty if this person has no logo.
                    </p>
                  </div>
                </div>
                <TextArea label="Bio" value={personForm.bio} onChange={(value) => setPersonForm((current) => ({ ...current, bio: value }))} rows={5} />
                <TextArea label="Focus" value={personForm.focus} onChange={(value) => setPersonForm((current) => ({ ...current, focus: value }))} rows={4} />
                <TextArea label="Contribution" value={personForm.contribution} onChange={(value) => setPersonForm((current) => ({ ...current, contribution: value }))} rows={4} />
                <div className="grid gap-5 md:grid-cols-2">
                  <Field
                    label="TikTok"
                    value={personForm.tiktok}
                    onChange={(value) => setPersonForm((current) => ({ ...current, tiktok: value }))}
                    placeholder="https://tiktok.com/@username"
                  />
                  <Field
                    label="Instagram"
                    value={personForm.instagram}
                    onChange={(value) => setPersonForm((current) => ({ ...current, instagram: value }))}
                    placeholder="https://instagram.com/username"
                  />
                  <Field
                    label="LinkedIn"
                    value={personForm.linkedin}
                    onChange={(value) => setPersonForm((current) => ({ ...current, linkedin: value }))}
                    placeholder="https://linkedin.com/in/username"
                  />
                  <Field
                    label="YouTube"
                    value={personForm.youtube}
                    onChange={(value) => setPersonForm((current) => ({ ...current, youtube: value }))}
                    placeholder="https://youtube.com/@channel"
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <MagneticButton
                    icon={savePhase === 'saving' ? <SpinnerGlyph /> : savePhase === 'saved' ? <CheckGlyph /> : null}
                    onClick={() =>
                      void run(async () => {
                        const payload = personPayload(personForm)
                        const saved = personSlug === 'new' ? await createPerson(payload) : await updatePerson(personSlug, payload)
                        await load({ personSlug: saved.slug })
                        setStatus('Person updated.')
                      })
                    }
                    className={saving ? 'pointer-events-none opacity-60' : ''}
                  >
                    Save person
                  </MagneticButton>
                  {personSlug !== 'new' ? (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!await showConfirm('Delete this person?', 'Delete Confirmation')) return
                        await deletePerson(personSlug)
                        await load({ personSlug: 'new' })
                        setStatus('Person deleted.')
                      }}
                      className="rounded-full border border-white/12 bg-white/4 px-5 py-3 text-xs tracking-[0.28em] text-white/72 uppercase transition-colors hover:bg-white/8"
                    >
                      Delete person
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {tab === 'news' ? (
          <section className="mt-8 grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
            <aside className="rounded-[28px] border border-white/10 bg-white/4 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs tracking-[0.24em] text-white/42 uppercase">News</p>
                  <p className="mt-2 text-sm text-white/56">Manage articles and highlights.</p>
                </div>
                <MiniAction
                  label="New Article"
                  onClick={() => {
                    setNewsSlug('new')
                    setNewsForm(newsFormFromValue())
                  }}
                />
              </div>
              <div className="mt-5 space-y-3">
                {newsItems.map((item) => (
                  <SidebarButton
                    key={item.slug}
                    active={newsSlug === item.slug}
                    title={resolveNewsText(item.title as NewsTextValue, 'id')}
                    subtitle={resolveNewsText(item.category as NewsTextValue, 'id')}
                    onClick={() => {
                      setNewsSlug(item.slug)
                      setNewsForm(newsFormFromValue(item))
                    }}
                  />
                ))}
              </div>
            </aside>

            <div className="rounded-[28px] border border-white/10 bg-white/4 p-6 sm:p-8">
              <div className="grid gap-5">
                <div className="grid gap-5 md:grid-cols-2">
                  <Field label="Slug" value={newsForm.slug} onChange={(value) => setNewsForm((current) => ({ ...current, slug: value }))} />
                  <Field label="Title (ID)" value={newsForm.titleId} onChange={(value) => setNewsForm((current) => ({ ...current, titleId: value }))} />
                  <Field label="Title (EN)" value={newsForm.titleEn} onChange={(value) => setNewsForm((current) => ({ ...current, titleEn: value }))} />
                  <Field label="Category (ID)" value={newsForm.categoryId} onChange={(value) => setNewsForm((current) => ({ ...current, categoryId: value }))} />
                  <Field label="Category (EN)" value={newsForm.categoryEn} onChange={(value) => setNewsForm((current) => ({ ...current, categoryEn: value }))} />
                  <Field label="Published at" value={newsForm.published_at} onChange={(value) => setNewsForm((current) => ({ ...current, published_at: value }))} placeholder="2026-03-24" />
                  <Field label="Read time" value={newsForm.read_time} onChange={(value) => setNewsForm((current) => ({ ...current, read_time: value }))} />
                  <Field label="Display order" value={newsForm.display_order ?? 0} onChange={(value) => setNewsForm((current) => ({ ...current, display_order: Number(value) || 0 }))} type="number" />
                  <div className="md:col-span-2">
                    <CloudinaryImageField
                      label="Cover image"
                      value={newsForm.cloudinary_public_id}
                      folder={newsForm.slug ? `rinzgroup/news/${newsForm.slug}` : 'rinzgroup/news'}
                      onChange={(value) => setNewsForm((current) => ({ ...current, cloudinary_public_id: value }))}
                      previewAlt={newsForm.titleId || newsForm.titleEn || 'News cover'}
                    />
                  </div>
                </div>
                <Toggle label="Feature this article on home" checked={Boolean(newsForm.featured)} onChange={(checked) => setNewsForm((current) => ({ ...current, featured: checked }))} />
                <TextArea label="Excerpt (ID)" value={newsForm.excerptId} onChange={(value) => setNewsForm((current) => ({ ...current, excerptId: value }))} rows={4} />
                <TextArea label="Excerpt (EN)" value={newsForm.excerptEn} onChange={(value) => setNewsForm((current) => ({ ...current, excerptEn: value }))} rows={4} />
                <TextArea label="Body HTML (ID)" value={newsForm.bodyHtmlId} onChange={(value) => setNewsForm((current) => ({ ...current, bodyHtmlId: value }))} rows={12} />
                <TextArea label="Body HTML (EN)" value={newsForm.bodyHtmlEn} onChange={(value) => setNewsForm((current) => ({ ...current, bodyHtmlEn: value }))} rows={12} />
                <TextArea label="Related slugs" value={newsForm.relatedSlugsText} onChange={(value) => setNewsForm((current) => ({ ...current, relatedSlugsText: value }))} rows={5} placeholder="One slug per line" />
                <div className="flex flex-wrap gap-3">
                  <MagneticButton
                    icon={savePhase === 'saving' ? <SpinnerGlyph /> : savePhase === 'saved' ? <CheckGlyph /> : null}
                    onClick={() =>
                      void run(async () => {
                        const payload = newsPayload(newsForm)
                        const saved = newsSlug === 'new' ? await createNews(payload) : await updateNews(newsSlug, payload)
                        await load({ newsSlug: saved.slug })
                        setStatus('News updated.')
                      })
                    }
                    className={saving ? 'pointer-events-none opacity-60' : ''}
                  >
                    Save article
                  </MagneticButton>
                  {newsSlug !== 'new' ? (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!await showConfirm('Delete this article?', 'Delete Confirmation')) return
                        await deleteNews(newsSlug)
                        await load({ newsSlug: 'new' })
                        setStatus('Article deleted.')
                      }}
                      className="rounded-full border border-white/12 bg-white/4 px-5 py-3 text-xs tracking-[0.28em] text-white/72 uppercase transition-colors hover:bg-white/8"
                    >
                      Delete article
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </section>
        ) : null}
      </section>
    </main>
  )
}
