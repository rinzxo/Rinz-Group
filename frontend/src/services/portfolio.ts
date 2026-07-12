import { collection, doc, getDoc, getDocs } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { mockSite } from '../data/mockSite'
import type { Locale, PortfolioEntry, PortfolioPayload } from '../types/portfolio'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api'

async function requestJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`)

  if (!response.ok) {
    throw new Error(`API request failed with status ${response.status}`)
  }

  return (await response.json()) as T
}

function withLocale(path: string, locale: Locale = 'id') {
  if (locale !== 'en') {
    return path
  }

  return path.includes('?') ? `${path}&locale=en` : `${path}?locale=en`
}

function normalizeText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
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
      const raw = item as Record<string, any>
      const public_id = normalizeText(raw.public_id ?? raw.publicId)
      if (!public_id) return null

      return {
        name: normalizeText(raw.name) || public_id.split('/').pop() || `Logo ${index + 1}`,
        public_id,
      }
    })
    .filter(Boolean) as Array<{ name: string; public_id: string }>
}

function sortByDisplayOrder<T extends { display_order?: number; name?: string; title?: string; slug?: string }>(items: T[]) {
  return [...items].sort((left, right) => {
    const leftOrder = left.display_order ?? Number.MAX_SAFE_INTEGER
    const rightOrder = right.display_order ?? Number.MAX_SAFE_INTEGER
    if (leftOrder !== rightOrder) return leftOrder - rightOrder
    return (left.name ?? left.title ?? left.slug ?? '').localeCompare(right.name ?? right.title ?? right.slug ?? '')
  })
}

async function readFirestorePortfolioData(): Promise<PortfolioPayload> {
  if (!db) {
    throw new Error('Firestore is not configured.')
  }

  const [siteSnapshot, entriesSnapshot] = await Promise.all([
    getDoc(doc(db, 'site_meta', 'main')),
    getDocs(collection(db, 'portfolio_entries')),
  ])

  const siteData = siteSnapshot.exists() ? siteSnapshot.data() ?? {} : {}
  const siteRecord = siteData as Record<string, any>
  const companySource = (siteRecord.company ?? siteRecord) as Record<string, any>
  const logo_library = normalizeLogoLibrary(siteRecord.logo_library ?? companySource.logo_library)

  const company = {
    name: normalizeText((companySource as Record<string, unknown>).name),
    label: normalizeText((companySource as Record<string, unknown>).label),
    headline: normalizeText((companySource as Record<string, unknown>).headline),
    description: normalizeText((companySource as Record<string, unknown>).description),
    story: normalizeText((companySource as Record<string, unknown>).story),
    mission: normalizeText((companySource as Record<string, unknown>).mission),
    vision: normalizeText((companySource as Record<string, unknown>).vision),
    pillars: Array.isArray(companySource.pillars)
      ? (companySource.pillars as unknown[]).map((item: unknown) => normalizeText(item)).filter(Boolean)
      : [],
    stats: Array.isArray(companySource.stats)
      ? (companySource.stats as unknown[]).map((item: unknown) => ({
          label: normalizeText((item as Record<string, unknown>)?.label),
          value: normalizeText((item as Record<string, unknown>)?.value),
        }))
      : [],
    logo_library,
  }

  return {
    company,
    logo_library,
    entries: sortByDisplayOrder(entriesSnapshot.docs.map((item) => item.data() as PortfolioEntry)),
  }
}

export async function getPortfolioData(locale: Locale = 'id'): Promise<PortfolioPayload> {
  try {
    if (locale === 'en') {
      try {
        return await requestJson<PortfolioPayload>(withLocale('/portfolio', locale))
      } catch {
        return await readFirestorePortfolioData()
      }
    }

    return await readFirestorePortfolioData()
  } catch {
    try {
      return await requestJson<PortfolioPayload>(withLocale('/portfolio', locale))
    } catch {
      return {
        company: mockSite.company,
        logo_library: mockSite.logo_library,
        entries: mockSite.entries,
      }
    }
  }
}

export async function getPortfolioEntry(slug: string, locale: Locale = 'id'): Promise<PortfolioEntry | null> {
  if (!slug) {
    return null
  }

  try {
    if (locale === 'en') {
      try {
        return await requestJson<PortfolioEntry | null>(withLocale(`/portfolio/${slug}`, locale))
      } catch {
        if (!db) {
          throw new Error('Firestore is not configured.')
        }

        const snapshot = await getDoc(doc(db, 'portfolio_entries', slug))
        return snapshot.exists() ? (snapshot.data() as PortfolioEntry) : mockSite.entries.find((entry) => entry.slug === slug) ?? null
      }
    }

    try {
      if (!db) {
        throw new Error('Firestore is not configured.')
      }

      const snapshot = await getDoc(doc(db, 'portfolio_entries', slug))
      return snapshot.exists() ? (snapshot.data() as PortfolioEntry) : mockSite.entries.find((entry) => entry.slug === slug) ?? null
    } catch {
      return await requestJson<PortfolioEntry | null>(withLocale(`/portfolio/${slug}`, locale))
    }
  } catch {
    try {
      if (!db) {
        throw new Error('Firestore is not configured.')
      }

      const snapshot = await getDoc(doc(db, 'portfolio_entries', slug))
      return snapshot.exists() ? (snapshot.data() as PortfolioEntry) : mockSite.entries.find((entry) => entry.slug === slug) ?? null
    } catch {
      return mockSite.entries.find((entry) => entry.slug === slug) ?? null
    }
  }
}
