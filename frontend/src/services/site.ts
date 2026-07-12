import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore'
import { auth, db, isAllowedAdminEmail } from '../lib/firebase'
import { mockAdminContent, mockNewsArticles, mockPeople, mockSite } from '../data/mockSite'
import type {
  AdminContentPayload,
  CompanyProfile,
  CoverageCity,
  CoverageMap,
  CoverageProvince,
  LeadPayload,
  NewsArticleDetail,
  NewsArticleSummary,
  PersonProfile,
  PortfolioEntry,
  SitePayload,
  Locale,
} from '../types/portfolio'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api'
const SITE_COLLECTION_NAME = 'site_meta'
const SITE_DOC_ID = 'main'
const ENTRIES_COLLECTION_NAME = 'portfolio_entries'
const PEOPLE_COLLECTION_NAME = 'people'
const NEWS_COLLECTION_NAME = 'news'

function normalizeText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function resolveLocalizedText(value: unknown, locale: Locale = 'id') {
  if (typeof value === 'string') {
    return normalizeText(value)
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return ''
  }

  const source = value as Record<string, unknown>
  const id = normalizeText(source.id)
  const en = normalizeText(source.en)

  if (locale === 'en') {
    return en || id
  }

  return id || en
}

function normalizeNewsArticleSummary(value: unknown, locale: Locale = 'id'): NewsArticleSummary {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}

  return {
    id: normalizeText(source.id),
    slug: normalizeText(source.slug),
    title: resolveLocalizedText(source.title, locale),
    category: resolveLocalizedText(source.category, locale),
    excerpt: resolveLocalizedText(source.excerpt, locale),
    published_at: normalizeText(source.published_at),
    read_time: normalizeText(source.read_time),
    cloudinary_public_id: normalizeText(source.cloudinary_public_id),
    featured: source.featured !== false,
    display_order: Number.isFinite(Number(source.display_order)) ? Number(source.display_order) : 0,
  }
}

function normalizeNewsArticleDetail(value: unknown, locale: Locale = 'id'): NewsArticleDetail {
  const source = normalizeNewsArticleSummary(value, locale)
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}

  return {
    ...source,
    body_html: resolveLocalizedText(raw.body_html, locale),
    related_slugs: Array.isArray(raw.related_slugs) ? raw.related_slugs.map((item) => normalizeText(item)).filter(Boolean) : [],
  }
}

function normalizeLogoLibrary(value: unknown) {
  if (!Array.isArray(value)) return []

  return value
    .map((item, index) => {
      if (typeof item === 'string') {
        const public_id = normalizeText(item)
        if (!public_id) return null
        return { name: public_id.split('/').pop() || `Logo ${index + 1}`, public_id }
      }

      if (!item || typeof item !== 'object') return null
      const raw = item as Record<string, unknown>
      const public_id = normalizeText(raw.public_id ?? raw.publicId)
      if (!public_id) return null

      return {
        name: normalizeText(raw.name) || public_id.split('/').pop() || `Logo ${index + 1}`,
        public_id,
      }
    })
    .filter(Boolean) as Array<{ name: string; public_id: string }>
}

function normalizeCoverageMap(value: unknown, locale: Locale = 'id'): CoverageMap | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined
  }

  const source = value as Record<string, unknown>
  const provinces: CoverageProvince[] = Array.isArray(source.provinces)
    ? source.provinces
        .map((province) => {
          if (!province || typeof province !== 'object' || Array.isArray(province)) {
            return null
          }

          const raw = province as Record<string, unknown>
          const province_code = normalizeText(raw.province_code).toUpperCase()
          const province_name = resolveLocalizedText(raw.province_name, locale)
          if (!province_code || !province_name) {
            return null
          }

          const cities: CoverageCity[] = Array.isArray(raw.cities)
            ? raw.cities
                .map((city) => {
                  if (typeof city === 'string') {
                    const name = normalizeText(city)
                    return name ? { name } : null
                  }

                  if (!city || typeof city !== 'object' || Array.isArray(city)) {
                    return null
                  }

                  const name = resolveLocalizedText((city as Record<string, unknown>).name, locale)
                  return name ? { name } : null
                })
                .filter((city): city is CoverageCity => Boolean(city))
            : []

          return {
            province_code,
            province_name,
            status: raw.status === 'planned' ? 'planned' : 'active',
            cities,
          }
        })
        .filter((province): province is CoverageProvince => Boolean(province))
    : []

  if (!provinces.length) {
    return undefined
  }

  return {
    title: resolveLocalizedText(source.title, locale),
    description: resolveLocalizedText(source.description, locale),
    provinces,
  }
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as T
  }

  if (!value || typeof value !== 'object') {
    return value
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([, nextValue]) => nextValue !== undefined)
      .map(([key, nextValue]) => [key, stripUndefined(nextValue)]),
  ) as T
}

function sortByDisplayOrder<T extends { display_order?: number; name?: string; title?: string; slug?: string }>(items: T[]) {
  return [...items].sort((left, right) => {
    const leftOrder = left.display_order ?? Number.MAX_SAFE_INTEGER
    const rightOrder = right.display_order ?? Number.MAX_SAFE_INTEGER
    if (leftOrder !== rightOrder) return leftOrder - rightOrder
    return (left.name ?? left.title ?? left.slug ?? '').localeCompare(right.name ?? right.title ?? right.slug ?? '')
  })
}

function normalizeCompanyDoc(value: unknown): CompanyProfile {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}

  return {
    name: normalizeText(source.name),
    label: normalizeText(source.label),
    headline: normalizeText(source.headline),
    description: normalizeText(source.description),
    story: normalizeText(source.story),
    mission: normalizeText(source.mission),
    vision: normalizeText(source.vision),
    pillars: Array.isArray(source.pillars) ? source.pillars.map((item) => normalizeText(item)).filter(Boolean) : [],
    stats: Array.isArray(source.stats)
      ? source.stats.map((item) => ({
          label: normalizeText((item as Record<string, unknown>)?.label),
          value: normalizeText((item as Record<string, unknown>)?.value),
        }))
      : [],
    logo_library: normalizeLogoLibrary(source.logo_library),
  }
}

async function readFirestoreSiteData(locale: Locale = 'id'): Promise<SitePayload> {
  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  const [siteSnapshot, entriesSnapshot, peopleSnapshot, newsSnapshot] = await Promise.all([
    getDoc(doc(db, SITE_COLLECTION_NAME, SITE_DOC_ID)),
    getDocs(collection(db, ENTRIES_COLLECTION_NAME)),
    getDocs(collection(db, PEOPLE_COLLECTION_NAME)),
    getDocs(collection(db, NEWS_COLLECTION_NAME)),
  ])

  const siteData = siteSnapshot.exists() ? siteSnapshot.data() ?? {} : {}
  const company = normalizeCompanyDoc((siteData as Record<string, unknown>).company ?? siteData)
  const logo_library = normalizeLogoLibrary((siteData as Record<string, unknown>).logo_library ?? company.logo_library)
  const coverage_map = normalizeCoverageMap((siteData as Record<string, unknown>).coverage_map, locale)
  const entries = sortByDisplayOrder(entriesSnapshot.docs.map((item) => item.data() as PortfolioEntry))
  const people = sortByDisplayOrder(peopleSnapshot.docs.map((item) => item.data() as PersonProfile))
  const featuredNews = sortByDisplayOrder(
    newsSnapshot.docs
      .map((item) => normalizeNewsArticleSummary(item.data(), locale))
      .filter((item) => item.featured !== false),
  )

  return {
    company: { ...company, logo_library },
    logo_library,
    coverage_map,
    entries,
    people,
    featuredNews: featuredNews.length ? featuredNews : sortByDisplayOrder(newsSnapshot.docs.map((item) => item.data() as NewsArticleSummary)),
  }
}

async function readFirestorePeopleData(): Promise<PersonProfile[]> {
  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  const snapshot = await getDocs(collection(db, PEOPLE_COLLECTION_NAME))
  return sortByDisplayOrder(snapshot.docs.map((item) => item.data() as PersonProfile))
}

async function readFirestoreNewsData(locale: Locale = 'id'): Promise<NewsArticleSummary[]> {
  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  const snapshot = await getDocs(collection(db, NEWS_COLLECTION_NAME))
  return sortByDisplayOrder(snapshot.docs.map((item) => normalizeNewsArticleSummary(item.data(), locale)))
}

async function readFirestoreAdminContent(): Promise<AdminContentPayload> {
  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  const [siteSnapshot, entriesSnapshot, peopleSnapshot, newsSnapshot] = await Promise.all([
    getDoc(doc(db, SITE_COLLECTION_NAME, SITE_DOC_ID)),
    getDocs(collection(db, ENTRIES_COLLECTION_NAME)),
    getDocs(collection(db, PEOPLE_COLLECTION_NAME)),
    getDocs(collection(db, NEWS_COLLECTION_NAME)),
  ])

  const siteData = siteSnapshot.exists() ? siteSnapshot.data() ?? {} : {}
  const company = normalizeCompanyDoc((siteData as Record<string, unknown>).company ?? siteData)
  const logo_library = normalizeLogoLibrary((siteData as Record<string, unknown>).logo_library ?? company.logo_library)
  const coverage_map = normalizeCoverageMap((siteData as Record<string, unknown>).coverage_map)
  const entries = sortByDisplayOrder(entriesSnapshot.docs.map((item) => item.data() as PortfolioEntry))
  const people = sortByDisplayOrder(peopleSnapshot.docs.map((item) => item.data() as PersonProfile))
  const news = sortByDisplayOrder(newsSnapshot.docs.map((item) => item.data() as NewsArticleDetail))

  return {
    company: { ...company, logo_library },
    logo_library,
    coverage_map,
    entries,
    people,
    news,
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  })

  if (!response.ok) {
    throw new Error(`API request failed with status ${response.status}`)
  }

  if (response.status === 204) {
    return null as T
  }

  return (await response.json()) as T
}

function withLocale(path: string, locale: Locale = 'id') {
  if (locale !== 'en') {
    return path
  }

  return path.includes('?') ? `${path}&locale=en` : `${path}?locale=en`
}

function withCoverageFallback<T extends { coverage_map?: CoverageMap }>(payload: T): T {
  if (payload.coverage_map?.provinces?.length) {
    return payload
  }

  return {
    ...payload,
    coverage_map: mockSite.coverage_map,
  }
}

function requireAdminUser() {
  const user = auth.currentUser

  if (!user?.email) {
    throw new Error('Please sign in with Google to save CMS changes.')
  }

  if (!isAllowedAdminEmail(user.email)) {
    throw new Error('This Google account is not allowed to edit the CMS.')
  }

  return user
}

async function readSiteDoc() {
  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  const snapshot = await getDoc(doc(db, SITE_COLLECTION_NAME, SITE_DOC_ID))
  return snapshot.exists() ? snapshot.data() : {}
}

export async function getSiteData(locale: Locale = 'id'): Promise<SitePayload> {
  if (locale === 'id') {
    try {
      return withCoverageFallback(await readFirestoreSiteData(locale))
    } catch {
      // fall through to API and mock fallback
    }
  }

  try {
    return withCoverageFallback(await requestJson<SitePayload>(withLocale('/site', locale)))
  } catch {
    // fall through to Firestore retry and final fallback
  }

  try {
    return withCoverageFallback(await readFirestoreSiteData(locale))
  } catch {
    return withCoverageFallback(mockSite)
  }
}

export async function getPeopleData(locale: Locale = 'id'): Promise<PersonProfile[]> {
  try {
    return await requestJson<PersonProfile[]>(withLocale('/people', locale))
  } catch {
    try {
      return await readFirestorePeopleData()
    } catch {
      return mockPeople
    }
  }
}

export async function getNewsData(locale: Locale = 'id'): Promise<NewsArticleSummary[]> {
  try {
    const apiItems = await requestJson<NewsArticleSummary[]>(withLocale('/news', locale))
    return apiItems.map((item) => normalizeNewsArticleSummary(item, locale))
  } catch {
    try {
      const items = await readFirestoreNewsData(locale)
      return items.map((item) => normalizeNewsArticleSummary(item, locale))
    } catch {
      return mockSite.featuredNews
    }
  }
}

export async function getNewsArticle(slug: string, locale: Locale = 'id'): Promise<NewsArticleDetail | null> {
  if (!slug) {
    return null
  }

  try {
    const article = await requestJson<NewsArticleDetail | null>(withLocale(`/news/${slug}`, locale))
    return article ? normalizeNewsArticleDetail(article, locale) : null
  } catch {
    try {
      if (!db) {
        throw new Error('Firestore is not configured.')
      }

      const snapshot = await getDoc(doc(db, NEWS_COLLECTION_NAME, slug))
      return snapshot.exists() ? normalizeNewsArticleDetail(snapshot.data(), locale) : mockNewsArticles.find((article) => article.slug === slug) ?? null
    } catch {
      return mockNewsArticles.find((article) => article.slug === slug) ?? null
    }
  }
}

export async function getAdminContent(): Promise<AdminContentPayload> {
  try {
    try {
      return withCoverageFallback(await readFirestoreAdminContent())
    } catch {
      return withCoverageFallback(await requestJson<AdminContentPayload>('/admin/content'))
    }
  } catch {
    try {
      return withCoverageFallback(await readFirestoreAdminContent())
    } catch {
      return withCoverageFallback(mockAdminContent)
    }
  }
}

export async function updateCompany(
  payload: Omit<CompanyProfile, 'logo_library'> & { coverage_map?: CoverageMap },
): Promise<Omit<CompanyProfile, 'logo_library'> & { coverage_map?: CoverageMap }> {
  requireAdminUser()

  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  const currentSite = await readSiteDoc()
  await setDoc(
    doc(db, SITE_COLLECTION_NAME, SITE_DOC_ID),
    stripUndefined({
      ...payload,
      logo_library: currentSite.logo_library ?? [],
      coverage_map: payload.coverage_map,
    }),
    { merge: true },
  )

  return payload
}

export async function updateLogoLibrary(payload: Array<{ name: string; public_id: string }>): Promise<Array<{ name: string; public_id: string }>> {
  requireAdminUser()

  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  await setDoc(
    doc(db, SITE_COLLECTION_NAME, SITE_DOC_ID),
    stripUndefined({ logo_library: payload }),
    { merge: true },
  )

  return payload
}

export async function createEntry(payload: PortfolioEntry): Promise<PortfolioEntry> {
  requireAdminUser()

  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  await setDoc(doc(db, ENTRIES_COLLECTION_NAME, payload.slug), stripUndefined(payload))
  return payload
}

export async function updateEntry(previousSlug: string, payload: PortfolioEntry): Promise<PortfolioEntry> {
  requireAdminUser()

  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  if (previousSlug && previousSlug !== payload.slug) {
    await deleteDoc(doc(db, ENTRIES_COLLECTION_NAME, previousSlug))
  }

  await setDoc(doc(db, ENTRIES_COLLECTION_NAME, payload.slug), stripUndefined(payload))
  return payload
}

export async function deleteEntry(slug: string): Promise<void> {
  requireAdminUser()

  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  await deleteDoc(doc(db, ENTRIES_COLLECTION_NAME, slug))
}

export async function createPerson(payload: PersonProfile): Promise<PersonProfile> {
  requireAdminUser()

  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  await setDoc(doc(db, PEOPLE_COLLECTION_NAME, payload.slug), stripUndefined(payload))
  return payload
}

export async function updatePerson(previousSlug: string, payload: PersonProfile): Promise<PersonProfile> {
  requireAdminUser()

  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  if (previousSlug && previousSlug !== payload.slug) {
    await deleteDoc(doc(db, PEOPLE_COLLECTION_NAME, previousSlug))
  }

  await setDoc(doc(db, PEOPLE_COLLECTION_NAME, payload.slug), stripUndefined(payload))
  return payload
}

export async function deletePerson(slug: string): Promise<void> {
  requireAdminUser()

  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  await deleteDoc(doc(db, PEOPLE_COLLECTION_NAME, slug))
}

export async function createNews(payload: NewsArticleDetail): Promise<NewsArticleDetail> {
  requireAdminUser()

  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  await setDoc(doc(db, NEWS_COLLECTION_NAME, payload.slug), stripUndefined(payload))
  return payload
}

export async function updateNews(previousSlug: string, payload: NewsArticleDetail): Promise<NewsArticleDetail> {
  requireAdminUser()

  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  if (previousSlug && previousSlug !== payload.slug) {
    await deleteDoc(doc(db, NEWS_COLLECTION_NAME, previousSlug))
  }

  await setDoc(doc(db, NEWS_COLLECTION_NAME, payload.slug), stripUndefined(payload))
  return payload
}

export async function deleteNews(slug: string): Promise<void> {
  requireAdminUser()

  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  await deleteDoc(doc(db, NEWS_COLLECTION_NAME, slug))
}

type CloudinarySignaturePayload = {
  folder?: string
  public_id?: string
  overwrite?: boolean
  timestamp?: number
}

type CloudinarySignatureResponse = {
  cloudName: string
  apiKey: string
  folder: string
  timestamp: string
  publicId: string
  signature: string
}

export type CloudinaryUploadResult = {
  public_id: string
  secure_url: string
  width?: number
  height?: number
  original_filename?: string
}

const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ?? 'demo'
const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET ?? ''

async function requestCloudinarySignature(payload: CloudinarySignaturePayload): Promise<CloudinarySignatureResponse> {
  return requestJson<CloudinarySignatureResponse>('/admin/media/signature', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function uploadCloudinaryImage(
  file: File,
  options?: CloudinarySignaturePayload,
): Promise<CloudinaryUploadResult> {
  if (CLOUDINARY_UPLOAD_PRESET) {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET)

    const folder = options?.folder?.trim()
    const publicId = options?.public_id?.trim()

    if (folder) {
      formData.append('folder', folder)
    }

    if (publicId) {
      formData.append('public_id', publicId)
    }

    const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
      method: 'POST',
      body: formData,
    })

    if (!response.ok) {
      throw new Error(`Cloudinary upload failed with status ${response.status}`)
    }

    return (await response.json()) as CloudinaryUploadResult
  }

  const timestamp = options?.timestamp ?? Math.floor(Date.now() / 1000)
  const signaturePayload: CloudinarySignaturePayload = {
    folder: options?.folder,
    public_id: options?.public_id,
    overwrite: options?.overwrite ?? true,
    timestamp,
  }

  const signature = await requestCloudinarySignature(signaturePayload)
  const uploadUrl = `https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`
  const formData = new FormData()

  formData.append('file', file)
  formData.append('api_key', signature.apiKey)
  formData.append('timestamp', signature.timestamp)
  formData.append('signature', signature.signature)

  if (signature.folder) {
    formData.append('folder', signature.folder)
  }

  if (signature.publicId) {
    formData.append('public_id', signature.publicId)
  }

  const response = await fetch(uploadUrl, {
    method: 'POST',
    body: formData,
  })

  if (!response.ok) {
    throw new Error(`Cloudinary upload failed with status ${response.status}`)
  }

  return (await response.json()) as CloudinaryUploadResult
}

export async function submitLead(payload: LeadPayload): Promise<{ ok: true }> {
  return requestJson<{ ok: true }>('/leads', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}
