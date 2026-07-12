import { db, hasFirebaseConfig } from '../firebase.js'
import { mockNewsArticles, mockSite } from '../data/mockSite.js'
import { normalizeLocaleValue, translateCachedList, translateCachedValue } from './translationService.js'

const entriesCollectionName = process.env.FIRESTORE_ENTRIES_COLLECTION ?? 'portfolio_entries'
const peopleCollectionName = process.env.FIRESTORE_PEOPLE_COLLECTION ?? 'people'
const newsCollectionName = process.env.FIRESTORE_NEWS_COLLECTION ?? 'news'
const siteCollectionName = process.env.FIRESTORE_SITE_COLLECTION ?? 'site_meta'
const leadsCollectionName = process.env.FIRESTORE_LEADS_COLLECTION ?? 'leads'
const siteDocId = process.env.FIRESTORE_SITE_DOC_ID ?? 'main'

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

let memoryStore = {
  company: clone(mockSite.company),
  logoLibrary: clone(mockSite.logo_library ?? mockSite.company.logo_library ?? []),
  coverageMap: clone(mockSite.coverage_map ?? null),
  entries: clone(mockSite.entries),
  people: clone(mockSite.people),
  news: clone(mockNewsArticles),
  leads: []
}

function normalizeText(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function normalizeLocalizedText(value) {
  if (typeof value === 'string') {
    return normalizeText(value)
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return ''
  }

  const source = value
  const id = normalizeText(source.id)
  const en = normalizeText(source.en)

  if (id && en) {
    return { id, en }
  }

  const fallback = id || en
  return fallback ? { id: fallback, en: fallback } : ''
}

function resolveLocalizedText(value, locale = 'id') {
  if (typeof value === 'string') {
    return normalizeText(value)
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return ''
  }

  const source = value
  const id = normalizeText(source.id)
  const en = normalizeText(source.en)

  if (locale === 'en') {
    return en || id
  }

  return id || en
}

function normalizeStringArray(value) {
  return Array.isArray(value) ? value.map((item) => normalizeText(item)).filter(Boolean) : []
}

function normalizeLogoLibrary(value) {
  if (!Array.isArray(value)) {
    return []
  }

  return value
    .map((item, index) => {
      if (typeof item === 'string') {
        const publicId = normalizeText(item)
        if (!publicId) return null
        const fallbackName = publicId.split('/').pop() || `Logo ${index + 1}`
        return { name: fallbackName, public_id: publicId }
      }

      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return null
      }

      const publicId = normalizeText(item.public_id ?? item.publicId)
      if (!publicId) return null

      return {
        name: normalizeText(item.name) || publicId.split('/').pop() || `Logo ${index + 1}`,
        public_id: publicId
      }
    })
    .filter(Boolean)
}

function normalizeCoverageMap(value, locale = 'id') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null
  }

  const provinces = Array.isArray(value.provinces)
    ? value.provinces
        .map((province) => {
          if (!province || typeof province !== 'object' || Array.isArray(province)) {
            return null
          }

          const provinceCode = normalizeText(province.province_code).toUpperCase()
          const provinceName = resolveLocalizedText(province.province_name, locale)
          if (!provinceCode || !provinceName) {
            return null
          }

          return {
            province_code: provinceCode,
            province_name: provinceName,
            status: province.status === 'planned' ? 'planned' : 'active',
            cities: Array.isArray(province.cities)
              ? province.cities
                  .map((city) => {
                    if (typeof city === 'string') {
                      const name = normalizeText(city)
                      return name ? { name } : null
                    }

                    if (!city || typeof city !== 'object' || Array.isArray(city)) {
                      return null
                    }

                    const name = resolveLocalizedText(city.name, locale)
                    return name ? { name } : null
                  })
                  .filter(Boolean)
              : []
          }
        })
        .filter(Boolean)
    : []

  if (!provinces.length) {
    return null
  }

  return {
    title: resolveLocalizedText(value.title, locale),
    description: resolveLocalizedText(value.description, locale),
    provinces
  }
}

function sortByDisplayOrder(items) {
  return [...items].sort((left, right) => {
    const leftOrder = left.display_order ?? Number.MAX_SAFE_INTEGER
    const rightOrder = right.display_order ?? Number.MAX_SAFE_INTEGER
    if (leftOrder !== rightOrder) {
      return leftOrder - rightOrder
    }
    return (left.name ?? left.title ?? left.slug ?? '').localeCompare(
      right.name ?? right.title ?? right.slug ?? ''
    )
  })
}

function normalizeSocialLinks(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {}
  }

  return Object.fromEntries(
    Object.entries(value)
      .map(([key, href]) => [normalizeText(key), normalizeText(href)])
      .filter(([key, href]) => key && href)
  )
}

function normalizeStyleProps(value) {
  const style = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return {
    backgroundColor: normalizeText(style.backgroundColor),
    color: normalizeText(style.color),
    padding: normalizeText(style.padding),
    paddingTop: normalizeText(style.paddingTop),
    paddingBottom: normalizeText(style.paddingBottom),
    borderRadius: normalizeText(style.borderRadius),
    gap: normalizeText(style.gap),
    minHeight: normalizeText(style.minHeight)
  }
}

function normalizeSiteSettings(value, brandName) {
  const siteSettings = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return {
    brand_name: normalizeText(siteSettings.brand_name) || brandName,
    mode: siteSettings.mode === 'light' ? 'light' : 'dark',
    primary_color: normalizeText(siteSettings.primary_color) || '#ffffff',
    secondary_color: normalizeText(siteSettings.secondary_color) || '#6d6d6d',
    background_color: normalizeText(siteSettings.background_color) || '#000000',
    text_color: normalizeText(siteSettings.text_color) || '#ffffff',
    muted_text_color: normalizeText(siteSettings.muted_text_color) || 'rgba(255,255,255,0.65)',
    font_heading: normalizeText(siteSettings.font_heading) || '"Space Grotesk", sans-serif',
    font_body: normalizeText(siteSettings.font_body) || '"Instrument Sans", sans-serif',
    site_radius: normalizeText(siteSettings.site_radius) || '28px',
    surface_style: ['glass', 'solid', 'outline'].includes(siteSettings.surface_style)
      ? siteSettings.surface_style
      : 'glass',
    spacing_scale: ['compact', 'balanced', 'airy'].includes(siteSettings.spacing_scale)
      ? siteSettings.spacing_scale
      : 'balanced',
    animation_preset: ['smooth', 'soft-fade', 'slide-elevation'].includes(siteSettings.animation_preset)
      ? siteSettings.animation_preset
      : 'smooth',
    navigation_style: ['topbar', 'floating', 'sidebar'].includes(siteSettings.navigation_style)
      ? siteSettings.navigation_style
      : 'floating'
  }
}

function normalizeBranding(value, brandName) {
  const siteSettings = normalizeSiteSettings({}, brandName)
  const branding = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return {
    primary_color: normalizeText(branding.primary_color) || siteSettings.primary_color,
    font_heading: normalizeText(branding.font_heading) || siteSettings.font_heading,
    site_radius: normalizeText(branding.site_radius) || siteSettings.site_radius,
    mode: branding.mode === 'light' ? 'light' : siteSettings.mode
  }
}

function normalizeLayoutBlock(block) {
  if (!block || typeof block !== 'object' || Array.isArray(block)) {
    return null
  }

  const base = {
    id: normalizeText(block.id),
    type: normalizeText(block.type),
    custom_css: normalizeText(block.custom_css),
    style_props: normalizeStyleProps(block.style_props)
  }

  const content = block.content && typeof block.content === 'object' && !Array.isArray(block.content) ? block.content : {}

  switch (base.type) {
    case 'Hero':
      return {
        ...base,
        type: 'Hero',
        variant: ['split', 'fullscreen', 'video'].includes(block.variant) ? block.variant : 'split',
        content: {
          eyebrow: normalizeText(content.eyebrow),
          title: normalizeText(content.title),
          description: normalizeText(content.description),
          image_public_id: normalizeText(content.image_public_id),
          video_public_id: normalizeText(content.video_public_id),
          primary_cta_label: normalizeText(content.primary_cta_label),
          primary_cta_url: normalizeText(content.primary_cta_url),
          secondary_cta_label: normalizeText(content.secondary_cta_label),
          secondary_cta_url: normalizeText(content.secondary_cta_url)
        }
      }
    case 'BentoGrid':
      return {
        ...base,
        type: 'BentoGrid',
        content: {
          eyebrow: normalizeText(content.eyebrow),
          title: normalizeText(content.title),
          items: Array.isArray(content.items)
            ? content.items.map((item) => ({
                title: normalizeText(item?.title),
                description: normalizeText(item?.description),
                metric: normalizeText(item?.metric),
                cloudinary_public_id: normalizeText(item?.cloudinary_public_id),
                span: normalizeText(item?.span) || '1x1'
              }))
            : []
        }
      }
    case 'ServiceList':
      return {
        ...base,
        type: 'ServiceList',
        variant: block.variant === 'list' ? 'list' : 'cards',
        content: {
          eyebrow: normalizeText(content.eyebrow),
          title: normalizeText(content.title),
          services: Array.isArray(content.services)
            ? content.services.map((item) => ({
                name: normalizeText(item?.name),
                description: normalizeText(item?.description),
                detail: normalizeText(item?.detail)
              }))
            : []
        }
      }
    case 'PortfolioGallery':
      return {
        ...base,
        type: 'PortfolioGallery',
        content: {
          eyebrow: normalizeText(content.eyebrow),
          title: normalizeText(content.title),
          cloudinary_folder_path: normalizeText(content.cloudinary_folder_path),
          image_ids: normalizeStringArray(content.image_ids)
        }
      }
    case 'InteractiveContact':
      return {
        ...base,
        type: 'InteractiveContact',
        content: {
          eyebrow: normalizeText(content.eyebrow),
          title: normalizeText(content.title),
          description: normalizeText(content.description),
          success_message: normalizeText(content.success_message),
          button_label: normalizeText(content.button_label)
        }
      }
    case 'RichText':
      return {
        ...base,
        type: 'RichText',
        content: {
          eyebrow: normalizeText(content.eyebrow),
          title: normalizeText(content.title),
          body_html: normalizeText(content.body_html)
        }
      }
    case 'StatsStrip':
      return {
        ...base,
        type: 'StatsStrip',
        content: {
          eyebrow: normalizeText(content.eyebrow),
          stats: Array.isArray(content.stats)
            ? content.stats.map((item) => ({
                label: normalizeText(item?.label),
                value: normalizeText(item?.value)
              }))
            : []
        }
      }
    case 'TestimonialCards':
      return {
        ...base,
        type: 'TestimonialCards',
        content: {
          eyebrow: normalizeText(content.eyebrow),
          title: normalizeText(content.title),
          testimonials: Array.isArray(content.testimonials)
            ? content.testimonials.map((item) => ({
                quote: normalizeText(item?.quote),
                author: normalizeText(item?.author),
                role: normalizeText(item?.role)
              }))
            : []
        }
      }
    case 'LogoCloud':
      return {
        ...base,
        type: 'LogoCloud',
        content: {
          eyebrow: normalizeText(content.eyebrow),
          title: normalizeText(content.title),
          logos: Array.isArray(content.logos)
            ? content.logos.map((item) => ({
                name: normalizeText(item?.name),
                public_id: normalizeText(item?.public_id)
              }))
            : []
        }
      }
    case 'SplitContent':
      return {
        ...base,
        type: 'SplitContent',
        content: {
          eyebrow: normalizeText(content.eyebrow),
          title: normalizeText(content.title),
          body: normalizeText(content.body),
          image_public_id: normalizeText(content.image_public_id),
          reverse: content.reverse === true
        }
      }
    case 'FAQ':
      return {
        ...base,
        type: 'FAQ',
        content: {
          eyebrow: normalizeText(content.eyebrow),
          title: normalizeText(content.title),
          items: Array.isArray(content.items)
            ? content.items.map((item) => ({
                question: normalizeText(item?.question),
                answer: normalizeText(item?.answer)
              }))
            : []
        }
      }
    case 'CTASection':
      return {
        ...base,
        type: 'CTASection',
        content: {
          eyebrow: normalizeText(content.eyebrow),
          title: normalizeText(content.title),
          description: normalizeText(content.description),
          cta_label: normalizeText(content.cta_label),
          cta_url: normalizeText(content.cta_url)
        }
      }
    default:
      return null
  }
}

function normalizeLayoutConfig(value) {
  if (!Array.isArray(value)) {
    return []
  }
  return value.map((block) => normalizeLayoutBlock(block)).filter(Boolean)
}

function normalizePage(page, index) {
  return {
    id: normalizeText(page?.id) || `page-${index + 1}`,
    slug: page?.is_home ? '' : normalizeText(page?.slug),
    title: normalizeText(page?.title) || `Page ${index + 1}`,
    show_in_nav: page?.show_in_nav !== false,
    is_home: page?.is_home === true,
    seo: {
      title: normalizeText(page?.seo?.title) || normalizeText(page?.title) || `Page ${index + 1}`,
      description: normalizeText(page?.seo?.description)
    },
    layout_config: normalizeLayoutConfig(page?.layout_config)
  }
}

function normalizePages(value, fallbackLayoutConfig, name, description) {
  const pages = Array.isArray(value) ? value.map((page, index) => normalizePage(page, index)) : []
  if (!pages.length) {
    return [
      {
        id: 'page-home',
        slug: '',
        title: 'Home',
        show_in_nav: true,
        is_home: true,
        seo: { title: name, description },
        layout_config: normalizeLayoutConfig(fallbackLayoutConfig)
      }
    ]
  }

  if (!pages.some((page) => page.is_home)) {
    pages[0] = { ...pages[0], is_home: true, slug: '' }
  }

  return pages.map((page, index) =>
    page.is_home ? { ...page, slug: '', id: page.id || `page-${index + 1}` } : page
  )
}

function normalizeNavConfig(value, siteSettings) {
  const nav = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return {
    style: ['topbar', 'floating', 'sidebar'].includes(nav.style) ? nav.style : siteSettings.navigation_style,
    sticky: nav.sticky !== false,
    cta_label: normalizeText(nav.cta_label) || 'Contact',
    cta_url: normalizeText(nav.cta_url) || '/contact',
    show_cta: nav.show_cta !== false,
    transition_preset: ['smooth', 'soft-fade', 'slide-elevation'].includes(nav.transition_preset)
      ? nav.transition_preset
      : siteSettings.animation_preset
  }
}

function normalizeFooterConfig(value, name) {
  const footer = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return {
    style: ['simple', 'stacked', 'editorial'].includes(footer.style) ? footer.style : 'editorial',
    tagline: normalizeText(footer.tagline) || `Built under ${name}.`,
    copyright: normalizeText(footer.copyright) || `© ${new Date().getFullYear()} ${name}`,
    show_socials: footer.show_socials !== false,
    cta_label: normalizeText(footer.cta_label) || 'Start a project',
    cta_url: normalizeText(footer.cta_url) || '/contact'
  }
}

function normalizeSiteConfig(value) {
  const siteConfig = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return {
    hero_label: normalizeText(siteConfig.hero_label),
    hero_title: normalizeText(siteConfig.hero_title),
    hero_description: normalizeText(siteConfig.hero_description),
    primary_cta_label: normalizeText(siteConfig.primary_cta_label),
    primary_cta_url: normalizeText(siteConfig.primary_cta_url),
    feature_points: normalizeStringArray(siteConfig.feature_points),
    sections: Array.isArray(siteConfig.sections)
      ? siteConfig.sections.map((section) => ({
          heading: normalizeText(section?.heading),
          body: normalizeText(section?.body)
        }))
      : []
  }
}

function normalizeEntry(value) {
  const name = normalizeText(value?.name)
  const legacyBranding = normalizeBranding(value?.branding, name)
  const siteSettings = normalizeSiteSettings(value?.site_settings, name)
  const mergedSiteSettings = {
    ...siteSettings,
    mode: siteSettings.mode || legacyBranding.mode,
    primary_color: siteSettings.primary_color || legacyBranding.primary_color,
    font_heading: siteSettings.font_heading || legacyBranding.font_heading,
    site_radius: siteSettings.site_radius || legacyBranding.site_radius
  }

  return {
    slug: normalizeText(value?.slug),
    name,
    tagline: normalizeText(value?.tagline),
    description: normalizeText(value?.description),
    industry: normalizeText(value?.industry),
    kind: value?.kind === 'partner' ? 'partner' : 'business',
    cloudinary_folder_path: normalizeText(value?.cloudinary_folder_path),
    logo_image_public_id: normalizeText(value?.logo_image_public_id),
    banner_image_public_id: normalizeText(value?.banner_image_public_id),
    social_links: normalizeSocialLinks(value?.social_links),
    project_mode: value?.project_mode === 'external' ? 'external' : 'builder',
    external_url: normalizeText(value?.external_url),
    external_cta_label: normalizeText(value?.external_cta_label) || 'Visit project',
    external_link_behavior:
      value?.external_link_behavior === 'direct' ? 'direct' : 'subdomain-alias',
    display_order: Number.isFinite(Number(value?.display_order)) ? Number(value.display_order) : 0,
    show_on_home: value?.show_on_home !== false,
    site_config: normalizeSiteConfig(value?.site_config),
    branding: legacyBranding,
    layout_config: normalizeLayoutConfig(value?.layout_config),
    template_key: ['blank', 'modern', 'minimalist', 'editorial', 'luxury'].includes(value?.template_key)
      ? value.template_key
      : 'blank',
    site_settings: mergedSiteSettings,
    pages: normalizePages(value?.pages, value?.layout_config, name, normalizeText(value?.description)),
    nav_config: normalizeNavConfig(value?.nav_config, mergedSiteSettings),
    footer_config: normalizeFooterConfig(value?.footer_config, name)
  }
}

function normalizePerson(value) {
  return {
    slug: normalizeText(value?.slug),
    name: normalizeText(value?.name),
    role: normalizeText(value?.role),
    bio: normalizeText(value?.bio),
    focus: normalizeText(value?.focus),
    contribution: normalizeText(value?.contribution),
    cloudinary_public_id: normalizeText(value?.cloudinary_public_id),
    organization_logo_public_id: normalizeText(value?.organization_logo_public_id),
    social_links: normalizeSocialLinks(value?.social_links),
    display_order: Number.isFinite(Number(value?.display_order)) ? Number(value.display_order) : 0
  }
}

function normalizeNews(value) {
  return {
    slug: normalizeText(value?.slug),
    title: normalizeLocalizedText(value?.title),
    category: normalizeLocalizedText(value?.category),
    excerpt: normalizeLocalizedText(value?.excerpt),
    published_at: normalizeText(value?.published_at),
    read_time: normalizeText(value?.read_time),
    cloudinary_public_id: normalizeText(value?.cloudinary_public_id),
    featured: value?.featured !== false,
    display_order: Number.isFinite(Number(value?.display_order)) ? Number(value.display_order) : 0,
    body_html: normalizeLocalizedText(value?.body_html),
    related_slugs: normalizeStringArray(value?.related_slugs)
  }
}

function companyTranslationOptions() {
  return { preserveTopLevelName: true }
}

function entryTranslationOptions() {
  return { preserveTopLevelName: true }
}

function personTranslationOptions() {
  return { preserveTopLevelName: true }
}

function newsTranslationOptions() {
  return {}
}

function normalizeCompany(value) {
  return {
    name: normalizeText(value?.name),
    label: normalizeText(value?.label),
    headline: normalizeText(value?.headline),
    description: normalizeText(value?.description),
    story: normalizeText(value?.story),
    mission: normalizeText(value?.mission),
    vision: normalizeText(value?.vision),
    pillars: normalizeStringArray(value?.pillars),
    logo_library: normalizeLogoLibrary(value?.logo_library),
    stats: Array.isArray(value?.stats)
      ? value.stats.map((stat) => ({
          label: normalizeText(stat?.label),
          value: normalizeText(stat?.value)
        }))
      : []
  }
}

function withId(id, data) {
  return { id, ...data }
}

function mapEntryDoc(id, data) {
  return withId(id, normalizeEntry(data))
}

function mapPersonDoc(id, data) {
  return withId(id, normalizePerson(data))
}

function mapNewsDoc(id, data) {
  return withId(id, normalizeNews(data))
}

function mapNewsSummary(article, locale = 'id') {
  return {
    id: article.id,
    slug: article.slug,
    title: resolveLocalizedText(article.title, locale),
    category: resolveLocalizedText(article.category, locale),
    excerpt: resolveLocalizedText(article.excerpt, locale),
    published_at: article.published_at,
    read_time: article.read_time,
    cloudinary_public_id: article.cloudinary_public_id,
    featured: article.featured,
    display_order: article.display_order
  }
}

function buildSitePayload(company, logoLibrary, entries, people, news, locale = 'id') {
  const sortedEntries = sortByDisplayOrder(entries)
  const sortedPeople = sortByDisplayOrder(people)
  const sortedNews = sortByDisplayOrder(news)
  const featuredNews = sortedNews.filter((article) => article.featured).map((article) => mapNewsSummary(article, locale))
  return {
    company,
    logo_library: logoLibrary,
    coverage_map: normalizeCoverageMap(memoryStore.coverageMap, locale),
    entries: sortedEntries,
    people: sortedPeople,
    featuredNews: featuredNews.length ? featuredNews : sortedNews.map((article) => mapNewsSummary(article, locale))
  }
}

function buildAdminPayload(company, logoLibrary, entries, people, news) {
  return {
    company,
    logo_library: logoLibrary,
    coverage_map: clone(memoryStore.coverageMap ?? null),
    entries: sortByDisplayOrder(entries),
    people: sortByDisplayOrder(people),
    news: sortByDisplayOrder(news)
  }
}

function setMemoryItem(collectionName, previousSlug, nextItem) {
  const normalizedPreviousSlug = normalizeText(previousSlug)
  const nextSlug = normalizeText(nextItem.slug)
  const currentItems = memoryStore[collectionName]
  const filteredItems = currentItems.filter(
    (item) => item.slug !== normalizedPreviousSlug && item.slug !== nextSlug
  )
  memoryStore = {
    ...memoryStore,
    [collectionName]: [...filteredItems, nextItem]
  }
  return nextItem
}

function deleteMemoryItem(collectionName, slug) {
  memoryStore = {
    ...memoryStore,
    [collectionName]: memoryStore[collectionName].filter((item) => item.slug !== normalizeText(slug))
  }
}

async function readCompany(locale = 'id') {
  if (!hasFirebaseConfig || !db) return clone(memoryStore.company)
  const snapshot = await db.collection(siteCollectionName).doc(siteDocId).get()
  if (!snapshot.exists) return clone(mockSite.company)

  const data = snapshot.data() ?? {}
  const company = normalizeCompany(data.company ?? data)
  return translateCachedValue('company', 'main', company, normalizeLocaleValue(locale), companyTranslationOptions())
}

async function readLogoLibrary() {
  if (!hasFirebaseConfig || !db) return clone(memoryStore.logoLibrary)
  const snapshot = await db.collection(siteCollectionName).doc(siteDocId).get()
  if (!snapshot.exists) {
    return clone(memoryStore.logoLibrary)
  }

  const data = snapshot.data() ?? {}
  const fromRoot = normalizeLogoLibrary(data.logo_library)
  if (fromRoot.length) {
    return fromRoot
  }

  return normalizeLogoLibrary(data.company?.logo_library)
}

async function readCoverageMap(locale = 'id') {
  if (!hasFirebaseConfig || !db) return clone(memoryStore.coverageMap ?? null)
  const snapshot = await db.collection(siteCollectionName).doc(siteDocId).get()
  if (!snapshot.exists) {
    return clone(memoryStore.coverageMap ?? null)
  }

  const data = snapshot.data() ?? {}
  return normalizeCoverageMap(data.coverage_map, locale) ?? clone(memoryStore.coverageMap ?? null)
}

async function readEntries(locale = 'id') {
  if (!hasFirebaseConfig || !db) return clone(memoryStore.entries)
  const snapshot = await db.collection(entriesCollectionName).get()
  const entries = snapshot.docs.map((item) => mapEntryDoc(item.id, item.data()))
  return translateCachedList(
    'portfolio_entries',
    entries,
    normalizeLocaleValue(locale),
    (item) => item.slug || item.id,
    entryTranslationOptions(),
  )
}

async function readPeople(locale = 'id') {
  if (!hasFirebaseConfig || !db) return clone(memoryStore.people)
  const snapshot = await db.collection(peopleCollectionName).get()
  const people = snapshot.docs.map((item) => mapPersonDoc(item.id, item.data()))
  return translateCachedList(
    'people',
    people,
    normalizeLocaleValue(locale),
    (item) => item.slug || item.id,
    personTranslationOptions(),
  )
}

async function readNews(locale = 'id') {
  if (!hasFirebaseConfig || !db) return clone(memoryStore.news)
  const snapshot = await db.collection(newsCollectionName).get()
  const news = snapshot.docs.map((item) => mapNewsDoc(item.id, item.data()))
  const safeLocale = normalizeLocaleValue(locale)
  return sortByDisplayOrder(news).map((article) => ({
    ...article,
    title: resolveLocalizedText(article.title, safeLocale),
    category: resolveLocalizedText(article.category, safeLocale),
    excerpt: resolveLocalizedText(article.excerpt, safeLocale),
    body_html: resolveLocalizedText(article.body_html, safeLocale)
  }))
}

async function upsertFirestoreItem(collectionName, previousSlug, item) {
  const nextSlug = normalizeText(item.slug)
  if (!nextSlug) throw new Error('Slug is required.')
  if (!db) throw new Error('Firestore is not configured.')
  const previousRef = normalizeText(previousSlug)
  if (previousRef && previousRef !== nextSlug) {
    await db.collection(collectionName).doc(previousRef).delete()
  }
  await db.collection(collectionName).doc(nextSlug).set(item)
  return withId(nextSlug, item)
}

async function deleteFirestoreItem(collectionName, slug) {
  if (!db) throw new Error('Firestore is not configured.')
  await db.collection(collectionName).doc(normalizeText(slug)).delete()
}

export async function getPortfolioPayload(locale = 'id') {
  const [company, logoLibrary, entries] = await Promise.all([readCompany(locale), readLogoLibrary(), readEntries(locale)])
  return { company, logo_library: logoLibrary, entries: sortByDisplayOrder(entries) }
}

export async function getPortfolioEntryBySlug(slug, locale = 'id') {
  const normalizedSlug = normalizeText(slug)
  if (!normalizedSlug) return null

  if (!hasFirebaseConfig || !db) {
    return clone(memoryStore.entries.find((entry) => entry.slug === normalizedSlug) ?? null)
  }

  const snapshot = await db.collection(entriesCollectionName).where('slug', '==', normalizedSlug).limit(1).get()
  if (snapshot.empty) return null

  const item = snapshot.docs[0]
  const entry = mapEntryDoc(item.id, item.data())
  return translateCachedValue('portfolio_entry', normalizedSlug, entry, normalizeLocaleValue(locale), entryTranslationOptions())
}

export async function getSitePayload(locale = 'id') {
  const [company, logoLibrary, coverageMap, entries, people, news] = await Promise.all([
    readCompany(locale),
    readLogoLibrary(),
    readCoverageMap(locale),
    readEntries(locale),
    readPeople(locale),
    readNews(locale)
  ])
  if (coverageMap) {
    memoryStore = { ...memoryStore, coverageMap: clone(coverageMap) }
  }
  return {
    ...buildSitePayload(company, logoLibrary, entries, people, news, locale),
    coverage_map: coverageMap
  }
}

export async function getPeoplePayload(locale = 'id') {
  return sortByDisplayOrder(await readPeople(locale))
}

export async function getNewsPayload(locale = 'id') {
  const safeLocale = normalizeLocaleValue(locale)
  return sortByDisplayOrder(await readNews(safeLocale)).map((article) => mapNewsSummary(article, safeLocale))
}

export async function getNewsArticleBySlug(slug, locale = 'id') {
  const normalizedSlug = normalizeText(slug)
  if (!normalizedSlug) return null

  if (!hasFirebaseConfig || !db) {
    return clone(memoryStore.news.find((article) => article.slug === normalizedSlug) ?? null)
  }

  const snapshot = await db.collection(newsCollectionName).where('slug', '==', normalizedSlug).limit(1).get()
  if (snapshot.empty) return null

  const item = snapshot.docs[0]
  const article = mapNewsDoc(item.id, item.data())
  const safeLocale = normalizeLocaleValue(locale)
  return {
    ...article,
    title: resolveLocalizedText(article.title, safeLocale),
    category: resolveLocalizedText(article.category, safeLocale),
    excerpt: resolveLocalizedText(article.excerpt, safeLocale),
    body_html: resolveLocalizedText(article.body_html, safeLocale)
  }
}

export async function getAdminContentPayload() {
  const [company, logoLibrary, coverageMap, entries, people, news] = await Promise.all([
    readCompany(),
    readLogoLibrary(),
    readCoverageMap(),
    readEntries(),
    readPeople(),
    readNews()
  ])
  if (coverageMap) {
    memoryStore = { ...memoryStore, coverageMap: clone(coverageMap) }
  }
  const payload = buildAdminPayload(company, logoLibrary, entries, people, news)
  return {
    ...payload,
    coverage_map: coverageMap
  }
}

export async function updateCompanyContent(payload) {
  const company = normalizeCompany(payload)
  const coverageMap = payload?.coverage_map === undefined
    ? clone(memoryStore.coverageMap ?? null)
    : normalizeCoverageMap(payload.coverage_map) ?? null
  const existingLogoLibrary = hasFirebaseConfig && db ? await readLogoLibrary() : clone(memoryStore.logoLibrary)
  const logoLibrary = payload?.logo_library !== undefined ? normalizeLogoLibrary(payload.logo_library) : existingLogoLibrary
  const companyToSave = { ...company, logo_library: logoLibrary }
  if (!hasFirebaseConfig || !db) {
    memoryStore = { ...memoryStore, company: companyToSave, logoLibrary, coverageMap }
    return clone(companyToSave)
  }
  await db.collection(siteCollectionName).doc(siteDocId).set(
    {
      company: companyToSave,
      logo_library: logoLibrary,
      coverage_map: coverageMap,
      ...companyToSave
    },
    { merge: true }
  )
  void translateCachedValue('company', 'main', companyToSave, 'en', companyTranslationOptions())
  return companyToSave
}

export async function updateLogoLibraryContent(payload) {
  const logoLibrary = normalizeLogoLibrary(payload)
  if (!hasFirebaseConfig || !db) {
    memoryStore = {
      ...memoryStore,
      logoLibrary,
      company: {
        ...memoryStore.company,
        logo_library: logoLibrary
      }
    }
    return clone(logoLibrary)
  }

  await db.collection(siteCollectionName).doc(siteDocId).set(
    {
      logo_library: logoLibrary,
      company: {
        ...(await readCompany()),
        logo_library: logoLibrary
      }
    },
    { merge: true }
  )
  return logoLibrary
}

export async function createOrUpdateEntry(previousSlug, payload) {
  const entry = normalizeEntry(payload)
  if (!entry.slug || !entry.name) throw new Error('Entry slug and name are required.')
  if (!hasFirebaseConfig || !db) return clone(setMemoryItem('entries', previousSlug, entry))
  const saved = await upsertFirestoreItem(entriesCollectionName, previousSlug, entry)
  void translateCachedValue('portfolio_entry', saved.slug, saved, 'en', entryTranslationOptions())
  return saved
}

export async function deleteEntryContent(slug) {
  if (!hasFirebaseConfig || !db) {
    deleteMemoryItem('entries', slug)
    return
  }
  await deleteFirestoreItem(entriesCollectionName, slug)
}

export async function createOrUpdatePerson(previousSlug, payload) {
  const person = normalizePerson(payload)
  if (!person.slug || !person.name) throw new Error('Person slug and name are required.')
  if (!hasFirebaseConfig || !db) return clone(setMemoryItem('people', previousSlug, person))
  const saved = await upsertFirestoreItem(peopleCollectionName, previousSlug, person)
  void translateCachedValue('people', saved.slug, saved, 'en', personTranslationOptions())
  return saved
}

export async function deletePersonContent(slug) {
  if (!hasFirebaseConfig || !db) {
    deleteMemoryItem('people', slug)
    return
  }
  await deleteFirestoreItem(peopleCollectionName, slug)
}

export async function createOrUpdateNews(previousSlug, payload) {
  const article = normalizeNews(payload)
  if (!article.slug || !article.title) throw new Error('News slug and title are required.')
  if (!hasFirebaseConfig || !db) return clone(setMemoryItem('news', previousSlug, article))
  const saved = await upsertFirestoreItem(newsCollectionName, previousSlug, article)
  return saved
}

export async function deleteNewsContent(slug) {
  if (!hasFirebaseConfig || !db) {
    deleteMemoryItem('news', slug)
    return
  }
  await deleteFirestoreItem(newsCollectionName, slug)
}

export async function submitLead(payload) {
  const lead = {
    slug: normalizeText(payload?.slug),
    name: normalizeText(payload?.name),
    email: normalizeText(payload?.email),
    company: normalizeText(payload?.company),
    message: normalizeText(payload?.message),
    created_at: new Date().toISOString()
  }

  if (!lead.slug || !lead.name || !lead.email || !lead.message) {
    throw new Error('Slug, name, email, and message are required.')
  }

  if (!hasFirebaseConfig || !db) {
    memoryStore = { ...memoryStore, leads: [...memoryStore.leads, lead] }
    return { ok: true }
  }

  await db.collection(leadsCollectionName).add(lead)
  return { ok: true }
}
