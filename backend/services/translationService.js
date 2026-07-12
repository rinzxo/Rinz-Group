import crypto from 'node:crypto'
import { db } from '../firebase.js'

const OPENAI_API_KEY = process.env.OPENAI_API_KEY?.trim() ?? ''
const OPENAI_MODEL = process.env.OPENAI_MODEL?.trim() ?? 'gpt-5.2'
const OPENAI_ENDPOINT = process.env.OPENAI_ENDPOINT?.trim() ?? 'https://api.openai.com/v1/responses'
const TRANSLATION_CACHE_COLLECTION = process.env.FIRESTORE_TRANSLATION_CACHE_COLLECTION ?? 'translation_cache'

const pendingTranslations = new Map()

function normalizeLocale(locale) {
  return locale === 'en' ? 'en' : 'id'
}

function normalizeText(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function safeSegment(value) {
  return normalizeText(value).replace(/[^a-zA-Z0-9_-]+/g, '_') || 'item'
}

function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`
  }

  if (!value || typeof value !== 'object') {
    return JSON.stringify(value)
  }

  const entries = Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)

  return `{${entries.join(',')}}`
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex')
}

function buildCacheId(namespace, key, locale, sourceHash) {
  return `${safeSegment(namespace)}__${safeSegment(key)}__${normalizeLocale(locale)}__${sourceHash}`
}

function extractOutputText(responseJson) {
  if (typeof responseJson?.output_text === 'string' && responseJson.output_text.trim()) {
    return responseJson.output_text.trim()
  }

  if (!Array.isArray(responseJson?.output)) {
    return ''
  }

  return responseJson.output
    .flatMap((item) => (Array.isArray(item?.content) ? item.content : []))
    .map((item) => {
      if (typeof item?.text === 'string') return item.text
      if (typeof item?.content === 'string') return item.content
      return ''
    })
    .filter(Boolean)
    .join('')
    .trim()
}

function parseJsonResponse(text) {
  const trimmed = normalizeText(text)
  if (!trimmed) {
    throw new Error('Empty translation response.')
  }

  try {
    return JSON.parse(trimmed)
  } catch {
    const start = trimmed.indexOf('{')
    const end = trimmed.lastIndexOf('}')
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1))
    }
    throw new Error('Translation response was not valid JSON.')
  }
}

function shouldPreserveValue(path, key, options = {}) {
  const preserveAnyDepthKeys = new Set([
    'slug',
    'id',
    'public_id',
    'cloudinary_public_id',
    'organization_logo_public_id',
    'banner_image_public_id',
    'cloudinary_folder_path',
    'external_url',
    'external_link_behavior',
    'project_mode',
    'template_key',
    'kind',
    'variant',
    'type',
    'custom_css',
    'style_props',
    'image_public_id',
    'video_public_id',
    'image_ids',
    'cta_url',
    'primary_cta_url',
    'secondary_cta_url',
    'related_slugs',
    'social_links',
    'logo_library',
    'published_at',
    'read_time',
    'brand_name',
    'mode',
    'primary_color',
    'secondary_color',
    'background_color',
    'text_color',
    'muted_text_color',
    'font_heading',
    'font_body',
    'site_radius',
    'surface_style',
    'spacing_scale',
    'animation_preset',
    'navigation_style',
    'style',
    'sticky',
    'show_cta',
    'transition_preset',
    'metric',
  ])

  const preserveTopLevelKeys = new Set([
    'display_order',
    'show_on_home',
    'show_in_nav',
    'is_home',
    'featured',
    'reverse',
  ])

  if (preserveAnyDepthKeys.has(key)) {
    return true
  }

  if (path.length === 0 && key === 'name' && options.preserveTopLevelName === true) {
    return true
  }

  if (path.length === 0 && preserveTopLevelKeys.has(key)) {
    return true
  }

  return false
}

function restoreSourceShape(source, translated, options = {}, path = []) {
  if (Array.isArray(source)) {
    const translatedArray = Array.isArray(translated) ? translated : []
    return source.map((item, index) =>
      restoreSourceShape(item, translatedArray[index], options, [...path, String(index)]),
    )
  }

  if (!source || typeof source !== 'object') {
    return translated === undefined ? source : translated
  }

  const sourceObject = source
  const translatedObject =
    translated && typeof translated === 'object' && !Array.isArray(translated) ? translated : {}
  const nextValue = {}

  for (const [key, sourceValue] of Object.entries(sourceObject)) {
    if (shouldPreserveValue(path, key, options)) {
      nextValue[key] = sourceValue
      continue
    }

    nextValue[key] = restoreSourceShape(sourceValue, translatedObject[key], options, [...path, key])
  }

  return nextValue
}

async function readCachedTranslation(cacheId) {
  if (!db) {
    return null
  }

  const snapshot = await db.collection(TRANSLATION_CACHE_COLLECTION).doc(cacheId).get()
  if (!snapshot.exists) {
    return null
  }

  const data = snapshot.data() ?? {}
  return data.translated_payload ?? null
}

async function writeCachedTranslation(cacheId, namespace, key, locale, sourceHash, sourcePayload, translatedPayload) {
  if (!db) {
    return
  }

  await db.collection(TRANSLATION_CACHE_COLLECTION).doc(cacheId).set(
    {
      namespace,
      cache_key: key,
      locale: normalizeLocale(locale),
      source_hash: sourceHash,
      source_payload: sourcePayload,
      translated_payload: translatedPayload,
      updated_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    },
    { merge: true },
  )
}

async function requestOpenAITranslation(sourcePayload) {
  if (!OPENAI_API_KEY) {
    return null
  }

  const body = {
    model: OPENAI_MODEL,
    input:
      'Translate the following JSON from Indonesian to English. Preserve the JSON structure exactly. Do not translate technical values such as slugs, URLs, IDs, public IDs, file paths, dates, or read times. Preserve HTML tags and attributes exactly, translating only the visible text inside them. Translate only user-facing content. Return valid JSON only.\n\n' +
      stableStringify(sourcePayload),
    text: {
      format: {
        type: 'json_object',
      },
    },
  }

  const response = await fetch(OPENAI_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const message = await response.text().catch(() => '')
    throw new Error(`OpenAI translation failed with status ${response.status}${message ? `: ${message}` : ''}`)
  }

  const data = await response.json()
  const outputText = extractOutputText(data)
  if (!outputText) {
    throw new Error('OpenAI translation returned no text.')
  }

  return parseJsonResponse(outputText)
}

export async function translateCachedValue(namespace, key, sourcePayload, locale, options = {}) {
  const safeLocale = normalizeLocale(locale)

  if (safeLocale !== 'en') {
    return sourcePayload
  }

  const sourceHash = sha256(stableStringify(sourcePayload))
  const cacheId = buildCacheId(namespace, key, safeLocale, sourceHash)

  if (pendingTranslations.has(cacheId)) {
    return pendingTranslations.get(cacheId)
  }

  const pending = (async () => {
    try {
      const cached = await readCachedTranslation(cacheId)
      if (cached) {
        return cached
      }

      const translated = await requestOpenAITranslation(sourcePayload)
      if (!translated) {
        return sourcePayload
      }

      const restored = restoreSourceShape(sourcePayload, translated, options)
      await writeCachedTranslation(cacheId, namespace, key, safeLocale, sourceHash, sourcePayload, restored)
      return restored
    } catch {
      return sourcePayload
    } finally {
      pendingTranslations.delete(cacheId)
    }
  })()

  pendingTranslations.set(cacheId, pending)
  return pending
}

export async function translateCachedList(namespace, items, locale, getKey, options = {}) {
  if (normalizeLocale(locale) !== 'en') {
    return items
  }

  const nextItems = await Promise.all(
    items.map((item, index) => translateCachedValue(namespace, getKey(item, index), item, locale, options)),
  )

  return nextItems
}

export function normalizeLocaleValue(locale) {
  return normalizeLocale(locale)
}
