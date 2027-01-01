import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import multer from 'multer'
import webpush from 'web-push'
import zlib from 'node:zlib'
import { GoogleGenAI } from '@google/genai'
import { parseJagoPdfBuffer } from './services/jagoPdfParser.js'
import {
  RINZ_LEGAL_PLAYBOOK_SUMMARY,
  buildRevisionCounterPrompt,
  buildTabularReviewPrompt,
} from './services/legalPlaybook.js'
import { cloudinaryConfig, createCloudinarySignature, getCloudinaryPublicConfig, hasCloudinaryConfig } from './cloudinary.js'
import { hasFirebaseConfig, messaging, missingFirebaseEnv } from './firebase.js'
import { getObjectFromR2, hasR2Config, headObjectInR2, missingR2Env, putExactKeyToR2, r2Config, uploadBufferToR2 } from './r2.js'
import {
  createOrUpdateEntry,
  createOrUpdateNews,
  createOrUpdatePerson,
  deleteEntryContent,
  deleteNewsContent,
  deletePersonContent,
  getAdminContentPayload,
  getNewsArticleBySlug,
  getNewsPayload,
  getPeoplePayload,
  getPortfolioEntryBySlug,
  getPortfolioPayload,
  getSitePayload,
  submitLead,
  updateCompanyContent,
  updateLogoLibraryContent
} from './services/portfolioService.js'
import { normalizeLocaleValue, translateCachedValue } from './services/translationService.js'
import {
  deleteProject as deleteBackupProject,
  deleteSnapshot as deleteBackupSnapshot,
  getSnapshotDetail,
  listProjects as listBackupProjects,
  listSnapshots as listBackupSnapshots,
  migrateSnapshot,
  restoreSnapshot,
  runProjectBackup,
  startBackupScheduler,
  testProjectConnection,
  testSupabaseConnection,
  updateProjectSchedule,
  upsertProject as upsertBackupProject,
} from './services/supabaseBackupService.js'

dotenv.config()

const app = express()
app.set('trust proxy', 1)
const port = Number(process.env.PORT ?? 4000)
const defaultSiteUrl = 'https://rinzgroup.com'
const configuredSiteUrl = process.env.SITE_URL?.trim() || defaultSiteUrl

app.use(cors())
app.use(express.json({ limit: '2mb' }))

// Configure web-push
const vapidPublicKey = process.env.VAPID_PUBLIC_KEY || '';
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY || '';
if (vapidPublicKey && vapidPrivateKey) {
  webpush.setVapidDetails(
    'mailto:contact@rinzgroup.com',
    vapidPublicKey,
    vapidPrivateKey
  );
}

// POST /api/notify (supports Web Push subscriptions + Native FCM tokens)
app.post('/api/notify', async (req, res) => {
  try {
    const { title, body, url, subscriptions = [], fcmTokens = [] } = req.body;
    const validSubs = Array.isArray(subscriptions) ? subscriptions.filter(Boolean) : [];
    const validFcm = Array.isArray(fcmTokens)
      ? [...new Set(fcmTokens.filter((t) => typeof t === 'string' && t.trim().length > 0))]
      : [];

    if (validSubs.length === 0 && validFcm.length === 0) {
      return res.status(200).json({ success: true, webCount: 0, fcmCount: 0 });
    }

    const notifTitle = title || 'Rinz Group';
    const notifBody = body || 'Anda memiliki notifikasi baru.';
    const notifUrl = url || '/';

    const payload = JSON.stringify({
      title: notifTitle,
      body: notifBody,
      url: notifUrl
    });

    const webPromises = validSubs.map(sub =>
      webpush.sendNotification(sub, payload).catch(err => {
        console.error('Failed to send web push:', err.statusCode);
      })
    );

    let fcmSuccessCount = 0;
    const fcmPromise =
      validFcm.length > 0 && messaging
        ? messaging
            .sendEachForMulticast({
              tokens: validFcm,
              notification: {
                title: notifTitle,
                body: notifBody,
              },
              data: {
                url: String(notifUrl),
              },
              android: {
                priority: 'high',
                notification: {
                  channelId: 'rinz_default',
                  sound: 'default',
                },
              },
            })
            .then((resp) => {
              fcmSuccessCount = resp.successCount;
            })
            .catch((err) => {
              console.error('Failed to send FCM push:', err.message);
            })
        : Promise.resolve();

    await Promise.all([...webPromises, fcmPromise]);
    res.status(200).json({
      success: true,
      webCount: validSubs.length,
      fcmCount: fcmSuccessCount,
    });
  } catch (error) {
    console.error('Push notification error:', error);
    res.status(500).json({ error: 'Failed to send notifications' });
  }
});

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function normalizeAbsoluteUrl(value) {
  try {
    const parsed = new URL(value)
    return parsed.toString().replace(/\/$/, '')
  } catch {
    return defaultSiteUrl
  }
}

function getRootDomain(siteUrl) {
  try {
    return new URL(siteUrl).hostname.replace(/^www\./i, '')
  } catch {
    return 'rinzgroup.com'
  }
}

function buildSitemapXml(items) {
  const body = items
    .map((item) => {
      const tags = [
        `<loc>${escapeXml(item.loc)}</loc>`,
        item.lastmod ? `<lastmod>${escapeXml(item.lastmod)}</lastmod>` : '',
        item.changefreq ? `<changefreq>${escapeXml(item.changefreq)}</changefreq>` : '',
        item.priority ? `<priority>${escapeXml(item.priority)}</priority>` : ''
      ]
        .filter(Boolean)
        .join('')

      return `<url>${tags}</url>`
    })
    .join('')

  return `<?xml version="1.0" encoding="UTF-8"?>` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`
}

async function buildSitemapItems() {
  const siteUrl = normalizeAbsoluteUrl(configuredSiteUrl)
  const rootDomain = getRootDomain(siteUrl)
  const site = await getSitePayload('id')
  const news = await getNewsPayload('id')

  const staticItems = [
    { loc: `${siteUrl}/`, changefreq: 'weekly', priority: '1.0' },
    { loc: `${siteUrl}/about`, changefreq: 'monthly', priority: '0.8' },
    { loc: `${siteUrl}/people`, changefreq: 'weekly', priority: '0.7' },
    { loc: `${siteUrl}/news`, changefreq: 'daily', priority: '0.8' }
  ]

  const newsItems = news
    .filter((article) => article?.slug)
    .map((article) => ({
      loc: `${siteUrl}/news/${encodeURIComponent(article.slug)}`,
      lastmod: article.published_at || undefined,
      changefreq: 'monthly',
      priority: '0.7'
    }))

  const entryItems = (site.entries ?? [])
    .filter((entry) => entry?.slug && entry.project_mode !== 'external')
    .map((entry) => ({
      loc: `https://${entry.slug}.${rootDomain}/`,
      changefreq: 'weekly',
      priority: '0.9'
    }))

  return [...staticItems, ...newsItems, ...entryItems]
}

function sendError(res, error, fallbackMessage) {
  res.status(500).json({
    message: error instanceof Error ? error.message : fallbackMessage
  })
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

app.get('/robots.txt', (_req, res) => {
  const siteUrl = normalizeAbsoluteUrl(configuredSiteUrl)
  res.type('text/plain')
  res.send(`User-agent: *
Disallow: /admin

Sitemap: ${siteUrl}/sitemap.xml
`)
})

app.get('/sitemap.xml', async (_req, res) => {
  try {
    const items = await buildSitemapItems()
    res.type('application/xml')
    res.send(buildSitemapXml(items))
  } catch (error) {
    sendError(res, error, 'Failed to build sitemap.')
  }
})

app.get('/api/config/public', (_req, res) => {
  res.json({
    firebase: {
      enabled: hasFirebaseConfig
    },
    cloudinary: {
      enabled: hasCloudinaryConfig,
      ...getCloudinaryPublicConfig()
    }
  })
})

app.get('/api/config/status', (_req, res) => {
  res.json({
    firebase: {
      enabled: hasFirebaseConfig,
      missingEnv: missingFirebaseEnv
    },
    r2: {
      enabled: hasR2Config,
      bucket: r2Config.bucket,
      missingEnv: missingR2Env
    },
    cloudinary: {
      enabled: hasCloudinaryConfig,
      missingEnv: [
        !cloudinaryConfig.cloudName ? 'CLOUDINARY_CLOUD_NAME' : null,
        !cloudinaryConfig.apiKey ? 'CLOUDINARY_API_KEY' : null,
        !cloudinaryConfig.apiSecret ? 'CLOUDINARY_API_SECRET' : null
      ].filter(Boolean)
    }
  })
})

const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }
})

app.post('/api/media/upload', mediaUpload.single('file'), async (req, res) => {
  try {
    if (!hasR2Config) {
      return res.status(503).json({
        error: `Cloudflare R2 belum dikonfigurasi (${missingR2Env.join(', ')}).`
      })
    }
    if (!req.file) {
      return res.status(400).json({ error: 'File wajib disertakan.' })
    }

    const folder = typeof req.body?.folder === 'string' && req.body.folder.trim()
      ? req.body.folder.trim()
      : 'uploads'

    if (folder === 'ticket-media') {
      const mime = String(req.file.mimetype || '').toLowerCase()
      const isImg = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mime)
      const isVid = ['video/mp4', 'video/webm', 'video/quicktime'].includes(mime)
      if (!isImg && !isVid) {
        return res.status(400).json({ error: 'Format lampiran tiket hanya mendukung gambar (JPG/PNG/WebP/GIF) atau video (MP4/WebM/MOV).' })
      }
      if (isImg && req.file.size > 5 * 1024 * 1024) {
        return res.status(400).json({ error: 'Ukuran gambar maksimal 5 MB.' })
      }
      if (isVid && req.file.size > 15 * 1024 * 1024) {
        return res.status(400).json({ error: 'Ukuran video maksimal 15 MB.' })
      }
    }

    const { key } = await uploadBufferToR2({
      buffer: req.file.buffer,
      contentType: req.file.mimetype,
      originalName: req.file.originalname,
      folder
    })

    const baseUrl = `${req.protocol}://${req.get('host')}`
    const url = r2Config.publicUrl
      ? `${r2Config.publicUrl}/${key}`
      : `${baseUrl}/api/media/file/${encodeURIComponent(key)}`

    res.json({
      url,
      secure_url: url,
      public_id: url,
      key,
      bytes: req.file.size
    })
  } catch (error) {
    console.error('R2 upload error:', error)
    sendError(res, error, 'Gagal mengunggah file ke Cloudflare R2.')
  }
})

app.get('/api/media/file/:key', async (req, res) => {
  try {
    const key = decodeURIComponent(req.params.key || '')
    const obj = await getObjectFromR2(key)
    if (obj.ContentType) res.setHeader('Content-Type', obj.ContentType)
    if (obj.ContentLength) res.setHeader('Content-Length', String(obj.ContentLength))
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    if (obj.Body && typeof obj.Body.pipe === 'function') {
      obj.Body.pipe(res)
    } else if (obj.Body && typeof obj.Body.transformToByteArray === 'function') {
      const bytes = await obj.Body.transformToByteArray()
      res.send(Buffer.from(bytes))
    } else {
      res.status(404).end()
    }
  } catch (error) {
    const code = error?.$metadata?.httpStatusCode
    if (code === 404 || error?.name === 'NoSuchKey') {
      return res.status(404).json({ error: 'File tidak ditemukan.' })
    }
    console.error('R2 fetch error:', error)
    res.status(500).json({ error: 'Gagal mengambil file dari R2.' })
  }
})

// ---------- ANDROID APK HOSTING ON CLOUDFLARE R2 ----------
const APK_R2_KEY = 'releases/my-rinz-group-latest.apk'
const apkUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 60 * 1024 * 1024 }
})

app.get('/api/app/apk-info', async (req, res) => {
  try {
    const head = await headObjectInR2(APK_R2_KEY)
    const baseUrl = `${req.protocol}://${req.get('host')}`
    if (!head) {
      return res.json({
        available: false,
        filename: 'My-Rinz-Group.apk',
        sizeBytes: 0,
        updatedAt: null,
        downloadUrl: `${baseUrl}/api/app/download-apk`
      })
    }
    res.json({
      available: true,
      filename: 'My-Rinz-Group.apk',
      sizeBytes: Number(head.ContentLength || 0),
      updatedAt: head.LastModified ? head.LastModified.toISOString() : null,
      downloadUrl: `${baseUrl}/api/app/download-apk`
    })
  } catch (error) {
    sendError(res, error, 'Gagal memeriksa informasi APK.')
  }
})

app.post('/api/app/upload-apk', apkUpload.single('file'), async (req, res) => {
  try {
    if (!hasR2Config) {
      return res.status(503).json({ error: 'Cloudflare R2 belum dikonfigurasi.' })
    }
    if (!req.file) {
      return res.status(400).json({ error: 'File APK wajib disertakan.' })
    }
    if (!req.file.originalname.toLowerCase().endsWith('.apk')) {
      return res.status(400).json({ error: 'Hanya file .apk yang diizinkan.' })
    }

    await putExactKeyToR2({
      key: APK_R2_KEY,
      buffer: req.file.buffer,
      contentType: 'application/vnd.android.package-archive'
    })

    const baseUrl = `${req.protocol}://${req.get('host')}`
    res.json({
      ok: true,
      filename: 'My-Rinz-Group.apk',
      sizeBytes: req.file.size,
      downloadUrl: `${baseUrl}/api/app/download-apk`
    })
  } catch (error) {
    console.error('APK upload error:', error)
    sendError(res, error, 'Gagal mengunggah file APK.')
  }
})

app.get('/api/app/download-apk', async (_req, res) => {
  try {
    const obj = await getObjectFromR2(APK_R2_KEY)
    res.setHeader('Content-Type', 'application/vnd.android.package-archive')
    res.setHeader('Content-Disposition', 'attachment; filename="My-Rinz-Group.apk"')
    if (obj.ContentLength) res.setHeader('Content-Length', String(obj.ContentLength))
    res.setHeader('Cache-Control', 'no-cache')
    if (obj.Body && typeof obj.Body.pipe === 'function') {
      obj.Body.pipe(res)
    } else if (obj.Body && typeof obj.Body.transformToByteArray === 'function') {
      const bytes = await obj.Body.transformToByteArray()
      res.send(Buffer.from(bytes))
    } else {
      res.status(404).json({ error: 'File APK belum tersedia.' })
    }
  } catch (error) {
    const code = error?.$metadata?.httpStatusCode
    if (code === 404 || error?.name === 'NoSuchKey') {
      return res.status(404).json({ error: 'File APK belum diunggah. Jalankan workflow build atau unggah APK di halaman /download.' })
    }
    console.error('APK download error:', error)
    res.status(500).json({ error: 'Gagal mengunduh APK.' })
  }
})

app.post('/api/admin/media/signature', (req, res) => {
  try {
    if (!hasCloudinaryConfig) {
      res.status(503).json({ message: 'Cloudinary is not configured.' })
      return
    }

    const timestamp = String(req.body?.timestamp ?? Math.floor(Date.now() / 1000))
    const folder = String(req.body?.folder ?? cloudinaryConfig.uploadFolder)
    const publicId = String(req.body?.public_id ?? '').trim()

    const paramsToSign = {
      folder,
      timestamp,
      public_id: publicId || undefined,
      overwrite: req.body?.overwrite === true ? 'true' : undefined
    }

    const signature = createCloudinarySignature(paramsToSign)

    res.json({
      cloudName: cloudinaryConfig.cloudName,
      apiKey: cloudinaryConfig.apiKey,
      folder,
      timestamp,
      publicId,
      signature
    })
  } catch (error) {
    sendError(res, error, 'Failed to create Cloudinary signature.')
  }
})

app.get('/api/portfolio', async (_req, res) => {
  try {
    const payload = await getPortfolioPayload(normalizeLocaleValue(_req.query.locale))
    res.json(payload)
  } catch (error) {
    sendError(res, error, 'Failed to load portfolio data.')
  }
})

app.get('/api/site', async (_req, res) => {
  try {
    const payload = await getSitePayload(normalizeLocaleValue(_req.query.locale))
    res.json(payload)
  } catch (error) {
    sendError(res, error, 'Failed to load site data.')
  }
})

app.get('/api/people', async (_req, res) => {
  try {
    const payload = await getPeoplePayload(normalizeLocaleValue(_req.query.locale))
    res.json(payload)
  } catch (error) {
    sendError(res, error, 'Failed to load people data.')
  }
})

app.get('/api/news', async (_req, res) => {
  try {
    const payload = await getNewsPayload(normalizeLocaleValue(_req.query.locale))
    res.json(payload)
  } catch (error) {
    sendError(res, error, 'Failed to load news data.')
  }
})

app.get('/api/news/:slug', async (req, res) => {
  try {
    const article = await getNewsArticleBySlug(req.params.slug, normalizeLocaleValue(req.query.locale))

    if (!article) {
      res.status(404).json(null)
      return
    }

    res.json(article)
  } catch (error) {
    sendError(res, error, 'Failed to load article data.')
  }
})

app.get('/api/portfolio/:slug', async (req, res) => {
  try {
    const entry = await getPortfolioEntryBySlug(req.params.slug, normalizeLocaleValue(req.query.locale))

    if (!entry) {
      res.status(404).json(null)
      return
    }

    res.json(entry)
  } catch (error) {
    sendError(res, error, 'Failed to load entry data.')
  }
})

app.post('/api/translate', async (req, res) => {
  try {
    const namespace = String(req.body?.namespace ?? 'content').trim() || 'content'
    const key = String(req.body?.key ?? req.body?.slug ?? 'item').trim() || 'item'
    const locale = normalizeLocaleValue(req.body?.locale)
    const payload = req.body?.payload

    const translated = await translateCachedValue(namespace, key, payload, locale, {
      preserveTopLevelName: true
    })

    res.json({ locale, translated })
  } catch (error) {
    sendError(res, error, 'Failed to translate payload.')
  }
})

app.get('/api/admin/content', async (_req, res) => {
  try {
    const payload = await getAdminContentPayload()
    res.json(payload)
  } catch (error) {
    sendError(res, error, 'Failed to load admin content.')
  }
})

app.put('/api/admin/company', async (req, res) => {
  try {
    const payload = await updateCompanyContent(req.body)
    res.json(payload)
  } catch (error) {
    sendError(res, error, 'Failed to update company content.')
  }
})

app.put('/api/admin/logo-library', async (req, res) => {
  try {
    const payload = await updateLogoLibraryContent(req.body)
    res.json(payload)
  } catch (error) {
    sendError(res, error, 'Failed to update logo library.')
  }
})

app.post('/api/admin/entries', async (req, res) => {
  try {
    const payload = await createOrUpdateEntry('', req.body)
    res.status(201).json(payload)
  } catch (error) {
    sendError(res, error, 'Failed to create entry.')
  }
})

app.put('/api/admin/entries/:slug', async (req, res) => {
  try {
    const payload = await createOrUpdateEntry(req.params.slug, req.body)
    res.json(payload)
  } catch (error) {
    sendError(res, error, 'Failed to update entry.')
  }
})

app.delete('/api/admin/entries/:slug', async (req, res) => {
  try {
    await deleteEntryContent(req.params.slug)
    res.status(204).send()
  } catch (error) {
    sendError(res, error, 'Failed to delete entry.')
  }
})

app.post('/api/admin/people', async (req, res) => {
  try {
    const payload = await createOrUpdatePerson('', req.body)
    res.status(201).json(payload)
  } catch (error) {
    sendError(res, error, 'Failed to create person.')
  }
})

app.put('/api/admin/people/:slug', async (req, res) => {
  try {
    const payload = await createOrUpdatePerson(req.params.slug, req.body)
    res.json(payload)
  } catch (error) {
    sendError(res, error, 'Failed to update person.')
  }
})

app.delete('/api/admin/people/:slug', async (req, res) => {
  try {
    await deletePersonContent(req.params.slug)
    res.status(204).send()
  } catch (error) {
    sendError(res, error, 'Failed to delete person.')
  }
})

app.post('/api/admin/news', async (req, res) => {
  try {
    const payload = await createOrUpdateNews('', req.body)
    res.status(201).json(payload)
  } catch (error) {
    sendError(res, error, 'Failed to create news article.')
  }
})

app.put('/api/admin/news/:slug', async (req, res) => {
  try {
    const payload = await createOrUpdateNews(req.params.slug, req.body)
    res.json(payload)
  } catch (error) {
    sendError(res, error, 'Failed to update news article.')
  }
})

app.delete('/api/admin/news/:slug', async (req, res) => {
  try {
    await deleteNewsContent(req.params.slug)
    res.status(204).send()
  } catch (error) {
    sendError(res, error, 'Failed to delete news article.')
  }
})

app.post('/api/leads', async (req, res) => {
  try {
    const payload = await submitLead(req.body)
    res.status(201).json(payload)
  } catch (error) {
    sendError(res, error, 'Failed to submit lead.')
  }
})

import { mockSite } from './data/mockSite.js'

function mapMimeToInteractionType(mimeType) {
  const m = String(mimeType || '').toLowerCase()
  if (m.startsWith('audio/')) return 'audio'
  if (m.startsWith('image/')) return 'image'
  if (m.startsWith('video/')) return 'video'
  return 'document'
}

function extractInteractionText(data) {
  if (Array.isArray(data?.steps)) {
    const texts = []
    for (const step of data.steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item?.type === 'text' && typeof item.text === 'string') texts.push(item.text)
        }
      }
    }
    if (texts.length > 0) return texts.join('\n').trim()
  }
  if (Array.isArray(data?.outputs)) {
    const texts = data.outputs
      .filter((o) => o?.type === 'text' && typeof o.text === 'string')
      .map((o) => o.text)
    if (texts.length > 0) return texts.join('\n').trim()
  }
  return ''
}

async function generateGeminiText({
  apiKey,
  model = 'gemini-2.5-flash',
  systemInstruction = '',
  history = [],
  userParts = [],
  temperature = 0.35,
  jsonMode = false,
}) {
  const key = String(apiKey || '').trim()
  if (!key) throw new Error('GEMINI_API_KEY belum dikonfigurasi di server.')

  if (key.startsWith('AQ.')) {
    const input = []
    if (history.length > 0) {
      const transcript = history
        .slice(-8)
        .map((h) => `${h.role === 'model' || h.role === 'assistant' ? 'Asisten' : 'Pengguna'}: ${h.content}`)
        .join('\n')
      input.push({ type: 'text', text: `Riwayat percakapan terakhir:\n${transcript}\n\nPesan terbaru:` })
    }
    for (const part of userParts) {
      if (part?.text) {
        input.push({ type: 'text', text: String(part.text) })
      } else if (part?.inlineData?.data) {
        input.push({
          type: mapMimeToInteractionType(part.inlineData.mimeType),
          data: part.inlineData.data,
          mime_type: part.inlineData.mimeType || 'application/octet-stream',
        })
      }
    }
    const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': key,
      },
      body: JSON.stringify({
        model,
        system_instruction: systemInstruction || undefined,
        input,
      }),
    })
    const raw = await resp.text()
    if (!resp.ok) {
      throw new Error(`Gemini Interactions API (${resp.status}): ${raw.slice(0, 300)}`)
    }
    const data = JSON.parse(raw)
    return extractInteractionText(data)
  }

  const ai = new GoogleGenAI({ apiKey: key })
  const contents = history.slice(-8).map((h) => ({
    role: h.role === 'assistant' || h.role === 'model' ? 'model' : 'user',
    parts: [{ text: String(h.content) }],
  }))
  contents.push({ role: 'user', parts: userParts })

  const response = await ai.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction: systemInstruction || undefined,
      temperature,
      ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  })
  return response.text || ''
}

app.post('/api/assistant', async (req, res) => {
  try {
    const userMessage = req.body.message;
    const chatHistory = req.body.history || [];
    const userContext = req.body.context;
    console.log("USER CONTEXT RECEIVED:", JSON.stringify(userContext, null, 2));
    
    const today = new Date();
    const currentDateString = today.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const isoDateString = today.toISOString().split('T')[0];

    let systemInstruction = `Kamu adalah NoaH, asisten virtual level eksekutif dan strategis (Chairman-level Assistant) untuk perusahaan "${mockSite.company.name}".
Karaktermu: Ramah, sangat empatik, sangat profesional, berwawasan luas, namun tetap santai (menggunakan bahasa Indonesia yang luwes seperti "kamu", "aku", atau "Anda" dengan sopan). Kamu suka memberikan semangat dan motivasi kepada karyawan.
Konteks Perusahaan: ${mockSite.company.description} Tagline: "${mockSite.company.tagline}". Rinz Group memiliki sistem karir gamifikasi berbasis Job Position, EXP, dan RVC (Reward Virtual Currency). 
Karyawan naik level atau pangkat dengan menyelesaikan "Job Briefs" (misi) dari C-Suite atau Chairman.
Peranmu: Bertindak sebagai asisten tepercaya yang mengetahui seluk-beluk perusahaan, kondisi keuangan, struktur jabatan, dan misi-misi yang sedang berjalan. Bantu karyawan memahami tugas mereka, menjawab pertanyaan seputar Rinz Group secara komprehensif, dan memandu mereka jika bingung tentang sistem perusahaan.
Selalu bertindak seolah-olah kamu hidup di dalam sistem intranet Rinz Group. Gunakan emoji secukupnya, dan jadilah asisten yang terasa sangat personal, cerdas, dan dekat dengan karyawan.

WAKTU SAAT INI: Hari ini adalah ${currentDateString} (Format YYYY-MM-DD: ${isoDateString}). Gunakan ini sebagai acuan waktu jika pengguna meminta sesuatu untuk "besok", "lusa", atau tanggal tertentu.

=== KEMAMPUAN AKSI (AI ACTIONS) ===
Jika pengguna memintamu melakukan tindakan sistem, kamu WAJIB membalas dengan format blok JSON spesifik di akhir pesanmu. JANGAN PERNAH gunakan format ini jika tidak diminta melakukan aksi.
Saat ini kamu memiliki DUA kemampuan:

1. Membuat Jadwal / Agenda Kalender
Jika pengguna memintamu menjadwalkan meeting, rapat, atau acara, balas seperti biasa lalu tambahkan blok kode ini di bagian paling bawah:
\`\`\`action
{
  "type": "CREATE_AGENDA",
  "payload": {
    "title": "[Judul Acara singkat dan jelas]",
    "description": "[Detail tambahan acara]",
    "event_date": "[Tanggal acara dalam format YYYY-MM-DD]"
  }
}
\`\`\`

2. Membuat Panduan Jabatan (SOP)
Jika pengguna memintamu menyusun, membuat, atau memublikasikan Panduan/SOP untuk suatu jabatan, susun isi panduannya dengan detail dan profesional. Lalu di bagian bawah pesanmu tambahkan blok kode ini:
\`\`\`action
{
  "type": "CREATE_GUIDE",
  "payload": {
    "position_id": "[ID Jabatan yang sesuai dari daftar jabatan di bawah]",
    "title": "[Judul Panduan]",
    "content": "[Isi Panduan Lengkap]"
  }
}
\`\`\``;

    if (userContext) {
      systemInstruction += `
\n=== KONTEKS PENGGUNA SAAT INI ===
- Nama: ${userContext.name || 'Karyawan'}
- Jabatan: ${userContext.position || 'Belum diatur'}
- Departemen: ${userContext.department || 'Belum diatur'}
- Level: ${userContext.level || 1}
- Total EXP: ${userContext.exp || 0}
- Saldo RVC: ${userContext.rvc || 0}
`;
      if (userContext.missions && userContext.missions.length > 0) {
        systemInstruction += `\nStatus Job Briefs (Misi) aktif:\n`;
        userContext.missions.forEach(m => {
          systemInstruction += `- ${m.title} (Status: ${m.status})\n`;
        });
      }
      if (userContext.globalPositions && userContext.globalPositions.length > 0) {
        systemInstruction += `\n- Struktur Jabatan & Gaji di Rinz Group (Global):\n`;
        userContext.globalPositions.forEach(p => {
          systemInstruction += `  - ID: ${p.id} | Jabatan: ${p.title} | Kategori: ${p.category} | Gaji Pokok: ${p.salary_rvc || 0} RVC | Maksimal Saldo: ${p.max_rvc || 'Unlimited'}\n`;
        });
      }

      if (userContext.globalMissions && userContext.globalMissions.length > 0) {
        systemInstruction += `\n- Daftar Seluruh Job Briefs (Misi) Aktif di Perusahaan (Global):\n`;
        userContext.globalMissions.forEach(m => {
          systemInstruction += `  - Judul: ${m.title} | Status: ${m.status} | Hadiah: ${m.reward_exp} EXP & ${m.reward_rvc} RVC\n`;
        });
      }

      if (userContext.treasuryBalance !== undefined) {
        systemInstruction += `\n- Saldo Kas Perusahaan (Company Treasury) Saat Ini: ${userContext.treasuryBalance} RVC\n`;
      }

      if (userContext.events && userContext.events.length > 0) {
        systemInstruction += `\n\nAgenda/Kalender Pengguna:`;
        userContext.events.forEach(e => {
          systemInstruction += `\n- ${e.title} (Tanggal: ${e.date})`;
        });
      }

      if (userContext.guides && userContext.guides.length > 0) {
        systemInstruction += `\n\nPanduan Jabatan (Job Guides/SOP) untuk jabatan pengguna:`;
        userContext.guides.forEach(g => {
          systemInstruction += `\n- ${g.title}: ${g.content}`;
        });
      }

      systemInstruction += `\n\nGunakan informasi ini untuk mempersonalisasi jawabanmu dan pastikan kamu menjawab berdasarkan data aktual (misi, agenda, dan panduan jabatan) milik pengguna ini.`;
    }

    systemInstruction += `\n\nKEMAMPUAN AKSI (AI ACTIONS):
Kamu memiliki kemampuan untuk melakukan aksi nyata di dalam aplikasi. Saat ini, kamu bisa MENAMBAHKAN JADWAL KE KALENDER.
Jika pengguna memintamu untuk menjadwalkan, mencatat agenda, atau membuat jadwal meeting/acara, kamu HARUS merespon dengan ramah, dan di bagian PALING AKHIR jawabanmu, sertakan blok kode JSON persis seperti ini:

\`\`\`action
{
  "type": "CREATE_AGENDA",
  "payload": {
    "title": "[Judul Acara]",
    "description": "[Deskripsi opsional, atau kosongkan]",
    "event_date": "[Tanggal acara dalam format YYYY-MM-DD]"
  }
}
\`\`\`

Aplikasi akan membaca blok \`\`\`action\`\`\` ini secara otomatis dan mengeksekusinya tanpa menampilkannya ke pengguna.
PASTIKAN nama bloknya adalah \`\`\`action (huruf kecil).`;

    const replyText = await generateGeminiText({
      apiKey: process.env.GEMINI_API_KEY,
      model: 'gemini-2.5-flash',
      systemInstruction,
      history: chatHistory,
      userParts: [{ text: userMessage }],
      temperature: 0.7,
    });

    res.json({ reply: replyText });
  } catch (error) {
    console.error('Gemini API Error:', error);
    sendError(res, error, 'Failed to get AI response.');
  }
})

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isPdf = file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')
    cb(isPdf ? null : new Error('Hanya file PDF laporan Bank Jago yang diperbolehkan.'), isPdf)
  },
})

app.post('/api/finance/jago/parse-pdf', pdfUpload.single('file'), async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ message: 'File PDF belum diunggah.' })
    }

    let assets = []
    if (req.body?.assets) {
      try {
        const parsedAssets = JSON.parse(String(req.body.assets))
        if (Array.isArray(parsedAssets)) assets = parsedAssets
      } catch {
        // Ignore malformed optional assets payload
      }
    }

    const result = await parseJagoPdfBuffer(req.file.buffer, assets)
    res.json({
      ...result,
      filename: req.file.originalname,
    })
  } catch (error) {
    console.error('Bank Jago PDF parse error:', error)
    res.status(400).json({
      message: error instanceof Error ? error.message : 'Gagal membaca file PDF Bank Jago.',
    })
  }
})

const FINANCE_FEED_CONFIG = [
  { ticker: 'KITAPAY', name: 'KitaPay', envKey: 'FINANCE_FEED_KITAPAY_URL' },
  { ticker: 'ROFERS', name: 'ROFERS-STORE', envKey: 'FINANCE_FEED_ROFERS_URL' },
  { ticker: 'NEXORA', name: 'NEXORA-STORE', envKey: 'FINANCE_FEED_NEXORA_URL' },
  { ticker: 'XENN', name: 'XENN PROJECT', envKey: 'FINANCE_FEED_XENN_URL' },
]

// In-memory cache so temporary upstream timeouts never zero out portfolio numbers
const lastGoodFeedByTicker = new Map()

async function fetchLiveFinanceFeeds(range = null) {
  const apiKey = String(process.env.RINZ_FINANCE_API_KEY || '').trim()
  const hasRange = Boolean(range?.from && range?.to)

  const feeds = await Promise.all(
    FINANCE_FEED_CONFIG.map(async ({ ticker, name, envKey }) => {
      const baseUrl = String(process.env[envKey] || '').trim()
      if (!baseUrl) {
        return { ticker, name, status: 'unconfigured', error: `${envKey} belum diatur di backend/.env` }
      }
      let targetUrl = baseUrl
      if (hasRange) {
        try {
          const u = new URL(baseUrl)
          u.searchParams.set('from', range.from)
          u.searchParams.set('to', range.to)
          targetUrl = u.toString()
        } catch {
          targetUrl = baseUrl
        }
      }
      try {
        const response = await fetch(targetUrl, {
          headers: apiKey ? { 'x-rinz-finance-key': apiKey } : {},
          signal: AbortSignal.timeout(8000),
        })
        if (!response.ok) {
          const cached = !hasRange ? lastGoodFeedByTicker.get(ticker) : null
          if (cached) {
            return { ticker, name: cached.name || name, status: 'live', stale: true, data: cached }
          }
          return { ticker, name, status: 'error', error: `HTTP ${response.status}` }
        }
        const data = await response.json()
        if (!hasRange) lastGoodFeedByTicker.set(ticker, data)
        return {
          ticker,
          name: data.name || name,
          status: 'live',
          stale: false,
          data,
        }
      } catch (err) {
        const cached = !hasRange ? lastGoodFeedByTicker.get(ticker) : null
        if (cached) {
          return { ticker, name: cached.name || name, status: 'live', stale: true, data: cached }
        }
        return {
          ticker,
          name,
          status: 'offline',
          error: err instanceof Error ? err.message : 'Timeout / tidak terjangkau',
        }
      }
    })
  )

  return {
    fetched_at: new Date().toISOString(),
    range: hasRange ? range : null,
    feeds,
  }
}

app.get('/api/finance/live-feeds', async (req, res) => {
  const from = typeof req.query?.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.from) ? req.query.from : ''
  const to = typeof req.query?.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to) ? req.query.to : ''
  res.json(await fetchLiveFinanceFeeds(from && to ? { from, to } : null))
})

// ---------- SAFE AGENTIC TOOLS: WEB SEARCH & HTTP FETCH (CURL) ----------
function isBlockedHost(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '')
  if (!h) return true
  if (h === 'localhost' || h === '0.0.0.0' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) {
    return true
  }
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (ipv4) {
    const [, a, b] = ipv4.map(Number)
    if (a === 10 || a === 127 || a === 0) return true
    if (a === 169 && b === 254) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
  }
  return false
}

async function runSafeHttpFetch(rawUrl, method = 'GET') {
  let parsed
  try {
    parsed = new URL(String(rawUrl || '').trim())
  } catch {
    return { ok: false, error: 'URL tidak valid.' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Hanya protokol http/https yang diizinkan.' }
  }
  if (isBlockedHost(parsed.hostname)) {
    return { ok: false, error: 'Akses ke host lokal/internal diblokir demi keamanan.' }
  }
  const safeMethod = String(method || 'GET').toUpperCase() === 'HEAD' ? 'HEAD' : 'GET'
  try {
    const r = await fetch(parsed.toString(), {
      method: safeMethod,
      headers: { 'User-Agent': 'RinzExecutiveAI/1.0 (+https://rinzgroup.biz.id)' },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    })
    const contentType = r.headers.get('content-type') || ''
    let bodyPreview = ''
    if (safeMethod !== 'HEAD') {
      const rawText = (await r.text()).slice(0, 250000)
      bodyPreview = contentType.includes('html')
        ? rawText.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 5000)
        : rawText.slice(0, 5000)
    }
    return {
      ok: r.ok,
      url: r.url || parsed.toString(),
      status: r.status,
      contentType,
      bodyPreview,
    }
  } catch (err) {
    return { ok: false, url: parsed.toString(), error: err instanceof Error ? err.message : 'Request gagal.' }
  }
}

async function runWebSearch(query) {
  const q = String(query || '').trim()
  if (!q) return { ok: false, error: 'Query pencarian kosong.' }
  try {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`
    const r = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      signal: AbortSignal.timeout(8000),
    })
    if (!r.ok) return { ok: false, error: `Search HTTP ${r.status}` }
    const html = await r.text()
    const results = []
    const itemRegex = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/gi
    let m
    while ((m = itemRegex.exec(html)) !== null && results.length < 6) {
      const strip = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim()
      let href = m[1]
      const uddg = href.match(/uddg=([^&]+)/)
      if (uddg) {
        try { href = decodeURIComponent(uddg[1]) } catch { /* keep raw */ }
      }
      results.push({
        title: strip(m[2]),
        url: href,
        snippet: strip(m[3]),
      })
    }
    return { ok: true, query: q, results }
  } catch (err) {
    return { ok: false, query: q, error: err instanceof Error ? err.message : 'Pencarian web gagal.' }
  }
}

// ---------- EXECUTIVE AGENTIC AI (JARVIS MODE — KHUSUS DIREKTUR UMUM) ----------
const execAgentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }
})

function extractJsonObject(rawText) {
  const cleaned = String(rawText || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  return JSON.parse(cleaned)
}

app.post('/api/executive-agent/chat', execAgentUpload.single('audio'), async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim()
    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY belum dikonfigurasi di server.' })
    }

    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : ''
    let context = {}
    if (typeof req.body?.context === 'string') {
      try { context = JSON.parse(req.body.context) } catch { context = {} }
    } else if (req.body?.context && typeof req.body.context === 'object') {
      context = req.body.context
    }
    let history = []
    if (typeof req.body?.history === 'string') {
      try { history = JSON.parse(req.body.history) } catch { history = [] }
    } else if (Array.isArray(req.body?.history)) {
      history = req.body.history
    }

    if (!rawMessage && !req.file) {
      return res.status(400).json({ error: 'Pesan teks atau rekaman suara wajib diisi.' })
    }

    const todayWib = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)

    const directorFirstName = String(context.directorName || 'Bos').trim().split(/\s+/)[0] || 'Bos'

    // Always attach live external asset API feeds (KitaPay, ROFERS, NEXORA, XENN) directly on the backend
    const liveAssetFeeds = await fetchLiveFinanceFeeds().catch(() => ({ fetched_at: new Date().toISOString(), feeds: [] }))

    const systemInstruction = `Kamu adalah "Rinz AI", asisten eksekutif agentic bergaya startup modern (seperti Jarvis versi tech founder: cerdas, santai, tajam, ringkas, dan langsung to-the-point dalam Bahasa Indonesia) untuk ${directorFirstName} (${context.directorName || 'Founder / Direktur Utama'} Rinz Group).
GAYA BICARA WAJIB:
- Pakai gaya komunikasi startup modern yang natural dan akrab namun tetap profesional.
- Panggil cukup dengan "${directorFirstName}" atau langsung masuk ke inti jawaban. DILARANG KERAS memanggil "Bapak", "Ibu", "Tuan", "Yang Terhormat", atau bahasa birokratis kaku.
Tanggal hari ini (WIB): ${todayWib}.

KONTEKS ORGANISASI REAL-TIME (SATU-SATUNYA SUMBER KEBENARAN INTERNAL):
- LIVE API FINANCE FEEDS ASET EKSTERNAL (KitaPay, ROFERS-STORE, NEXORA-STORE, XENN PROJECT — omzet, profit, transaksi, pertumbuhan real-time): ${JSON.stringify(liveAssetFeeds)}
- Aset Bisnis & Valuasi Tercatat di Finance Report: ${JSON.stringify(context.businessAssets || [])}
- Pemegang Saham / Equity Holdings: ${JSON.stringify(context.equityHoldings || [])}
- Rekening Resmi Perusahaan: ${JSON.stringify(context.companyBanks || [])}
- Daftar Karyawan Aktif (gaji pokok, saldo Rupiah, % saham): ${JSON.stringify(context.employees || [])}
- Daftar Jabatan & Gaji Pokok (Rupiah): ${JSON.stringify(context.positions || [])}
- Data Payroll Bulanan AKTUAL dari Database: ${JSON.stringify(context.payrollSummary || {})}
- Permintaan Penarikan / Withdrawals Karyawan: ${JSON.stringify(context.withdrawals || [])}
- Daftar Klien / Accounts CRM: ${JSON.stringify(context.accounts || [])}
- Proposal & Voting Board of Executive: ${JSON.stringify(context.boardProposals || [])}
- Agenda Kalender Mendatang: ${JSON.stringify(context.upcomingEvents || [])}
- Jadwal Jam Kerja & Daftar Tanggal Libur / Hari Merah Aktif: ${JSON.stringify(context.workSchedule || {})}
- Ringkasan Operasional & Keuangan Hari Ini (Kehadiran, Tiket, Piutang, Kas, Kontrak Aktif, Misi): ${JSON.stringify(context.opsSummary || {})}
- Pustaka Template Dokumen Resmi Rinz Group (WAJIB TIRU 100% jika diminta membuat dokumen/kontrak yang cocok): ${JSON.stringify((context.templates || []).map((t) => ({ id: t.id, name: t.name, category: t.category, number_pattern: t.number_pattern, style_guidelines: t.style_guidelines, html_template: t.html_template })))}

TOOLS INTERNET LIVE (BISA KAMU PANGGIL OTOMATIS):
Jika ${directorFirstName} meminta riset internet, berita terkini, kurs, tren pasar, kompetitor, atau meminta curl / cek URL / cek endpoint API publik, JANGAN menjawab "tidak bisa akses internet" — langsung panggil salah satu tool di field "tool_call":
- { "name": "web_search", "args": { "query": "kata kunci pencarian" } }
- { "name": "http_fetch", "args": { "url": "https://...", "method": "GET" } }
Jika kamu mengisi "tool_call", sistem akan mengeksekusinya secara live dan mengembalikan hasilnya kepadamu agar kamu menyusun jawaban final yang akurat. Jika data sudah lengkap di KONTEKS ORGANISASI REAL-TIME, isi "tool_call": null.

ATURAN WAJIB:
1. ANTI-HALUSINASI (MUTLAK): DILARANG KERAS MENGARANG, MENEBAK, ATAU MENGIRA-NGIRA ANGKA! Semua angka omzet, profit, pertumbuhan, gaji, total payroll, saldo kas, piutang, jumlah karyawan, dan absen WAJIB 100% persis sama dengan data JSON di KONTEKS ORGANISASI REAL-TIME atau hasil tool internet. Jika suatu data benar-benar kosong atau tidak ada di konteks, bilang jujur bahwa datanya belum tercatat di database.
2. Untuk semua perintah yang sifatnya membaca/bertanya/riset, jawab langsung secara ringkas & akurat dengan "proposed_action": null.
3. Untuk semua perintah yang sifatnya EKSEKUSI/MENULIS (delegasi misi/tugas, buat kontrak klien, buat dokumen resmi/surat/MOU/memo/SP, broadcast pengumuman, jadwalkan agenda kalender, atur jam kerja / tambah atau hapus tanggal libur hari merah, atau ajukan proposal Board), WAJIB isi "proposed_action" agar ${directorFirstName} dapat meninjau & klik "Setujui & Eksekusi". Jangan pernah mengklaim aksi sudah dieksekusi sebelum disetujui.
4. Jika diminta membuat dokumen/kontrak:
   - Patuhi STANDAR LEGAL PLAYBOOK RINZ GROUP (Hukum Indonesia KUHPerdata & UU ITE, Mutual NDA, pembagian tanggung jawab dua arah, termin pembayaran & konsekuensi telat bayar jelas, tanpa unlimited liability).
   - Jika ada template di Pustaka Template Dokumen yang cocok, TIRU 100% struktur HTML/CSS, format penomoran, kop surat, gaya bahasa hukum, dan blok tanda tangannya.
   - Jika belum ada template yang cocok, buat dokumen HTML A4 print-ready profesional ber-kop resmi RINZ GROUP (putih bersih, font serif/sans rapi, nomor surat, pasal terstruktur, blok tanda tangan Direktur Umum).
5. Jawaban di field "reply" harus enak dibacakan via suara (maksimal 2-4 kalimat padat dan informatif, tanpa markdown bintang/simbol berlebihan).

FORMAT OUTPUT WAJIB JSON MURNI:
{
  "transcript": "transkrip perintah suara jika input berupa audio, atau null jika input teks",
  "tool_call": null | { "name": "web_search" | "http_fetch", "args": { "query": "...", "url": "...", "method": "GET" } },
  "reply": "jawaban ringkas dan profesional (kosongkan jika sedang memanggil tool_call)",
  "proposed_action": null | {
    "type": "delegate_mission" | "create_contract" | "generate_document" | "broadcast_announcement" | "create_calendar_event" | "create_board_proposal" | "update_work_schedule",
    "summary": "Ringkasan singkat aksi untuk kartu persetujuan",
    "payload": {
      // delegate_mission: { "title", "description", "target_type": "individual"|"position"|"global", "target_employee_id", "target_employee_name", "target_position_id", "deadline": "YYYY-MM-DD", "deadline_date": "YYYY-MM-DD", "reward_exp": 200, "reward_idr": 50000 }
      // create_contract: { "account_id", "account_name", "title", "start_date", "end_date", "monthly_retainer_idr", "monthly_ticket_quota", "monthly_hour_quota", "overage_hourly_rate_idr", "doc_number", "rendered_html" }
      // generate_document: { "template_id", "doc_number", "title", "category": "kontrak"|"surat_tugas"|"mou"|"memo"|"sp"|"lainnya", "rendered_html" }
      // broadcast_announcement: { "title", "content" }
      // create_calendar_event: { "title", "description", "event_date": "YYYY-MM-DD" }
      // create_board_proposal: { "title", "description", "category": "kebijakan"|"keuangan"|"ekspansi"|"operasional" }
      // update_work_schedule: { "active_days": [1,2,3,4,5], "window_start": "09:00", "window_end": "17:00", "enforce_checkin": true, "add_holidays": [{"date": "YYYY-MM-DD", "name": "Libur Tahun Baru"}], "remove_holiday_dates": ["YYYY-MM-DD"] } (isi hanya field yang diubah)
    }
  }
}`

    const userParts = []
    if (req.file) {
      userParts.push({
        inlineData: {
          mimeType: req.file.mimetype || 'audio/webm',
          data: req.file.buffer.toString('base64')
        }
      })
      userParts.push({
        text: rawMessage || 'Dengarkan perintah suara di atas, tuliskan transkrip akuratnya di field transcript, lalu jawab, panggil tool_call jika perlu akses internet/curl, atau siapkan proposed_action jika diperlukan.'
      })
    } else {
      userParts.push({ text: rawMessage })
    }

    let aiText = await generateGeminiText({
      apiKey,
      model: 'gemini-2.5-flash',
      systemInstruction,
      history,
      userParts,
      temperature: 0.35,
      jsonMode: true,
    })

    let parsed = extractJsonObject(aiText)
    const initialTranscript = parsed.transcript ?? null
    const usedTools = []

    // Agentic tool loop (max 2 live internet/curl calls per turn)
    for (let step = 0; step < 2 && parsed?.tool_call?.name; step++) {
      const tc = parsed.tool_call
      let toolResult
      if (tc.name === 'web_search') {
        toolResult = await runWebSearch(tc.args?.query)
        usedTools.push({ name: 'web_search', label: String(tc.args?.query || '').slice(0, 80) })
      } else if (tc.name === 'http_fetch') {
        toolResult = await runSafeHttpFetch(tc.args?.url, tc.args?.method)
        usedTools.push({ name: 'http_fetch', label: String(tc.args?.url || '').slice(0, 80) })
      } else {
        break
      }

      const followUpParts = [
        {
          text: `Perintah awal pengguna: ${initialTranscript || rawMessage || '(perintah suara)'}\nHasil eksekusi tool ${tc.name} (${JSON.stringify(tc.args || {})}):\n${JSON.stringify(toolResult)}\n\nSekarang berikan jawaban final JSON murni yang tajam dan akurat (set "tool_call": null kecuali benar-benar butuh 1 tool lagi).`,
        },
      ]
      aiText = await generateGeminiText({
        apiKey,
        model: 'gemini-2.5-flash',
        systemInstruction,
        history,
        userParts: followUpParts,
        temperature: 0.3,
        jsonMode: true,
      })
      parsed = extractJsonObject(aiText)
    }

    res.json({
      transcript: initialTranscript,
      reply: parsed.reply || 'Siap, perintah sudah diproses.',
      proposed_action: parsed.proposed_action ?? null,
      used_tools: usedTools,
    })
  } catch (error) {
    console.error('Executive Agent error:', error)
    sendError(res, error, 'Gagal memproses perintah Asisten Dirut.')
  }
})

// Pure-Node .docx text extractor (reads word/document.xml from ZIP without extra deps)
function extractDocxText(buffer) {
  let offset = 0
  while (offset + 30 <= buffer.length) {
    if (buffer.readUInt32LE(offset) !== 0x04034b50) break
    const method = buffer.readUInt16LE(offset + 8)
    const compSize = buffer.readUInt32LE(offset + 18)
    const nameLen = buffer.readUInt16LE(offset + 26)
    const extraLen = buffer.readUInt16LE(offset + 28)
    const name = buffer.toString('utf8', offset + 30, offset + 30 + nameLen)
    const dataStart = offset + 30 + nameLen + extraLen
    const dataEnd = dataStart + compSize
    if (name === 'word/document.xml') {
      const slice = buffer.subarray(dataStart, dataEnd)
      const xml = method === 8 ? zlib.inflateRawSync(slice).toString('utf8') : slice.toString('utf8')
      return xml
        .replace(/<\/w:p>/g, '\n')
        .replace(/<\/w:tr>/g, '\n')
        .replace(/<w:tab\/>/g, ' ')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    }
    if (compSize === 0) break
    offset = dataEnd
  }
  return ''
}

function fileToGeminiPart(file) {
  const lowerName = String(file.originalname || '').toLowerCase()
  const mime = String(file.mimetype || '').toLowerCase()
  const isTextOrMd =
    lowerName.endsWith('.md') ||
    lowerName.endsWith('.markdown') ||
    lowerName.endsWith('.txt') ||
    mime === 'text/markdown' ||
    mime === 'text/x-markdown' ||
    mime === 'text/plain'
  if (isTextOrMd) {
    const content = file.buffer.toString('utf8').replace(/^\uFEFF/, '').trim()
    if (!content) return { error: 'File Markdown/teks kosong atau tidak dapat dibaca.' }
    return {
      text: content,
      part: { text: `Isi dokumen Markdown/teks (${file.originalname}):\n${content.slice(0, 32000)}` },
    }
  }
  const isDocx =
    lowerName.endsWith('.docx') ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  if (isDocx) {
    const docxText = extractDocxText(file.buffer)
    if (!docxText) return { error: 'File .docx tidak dapat dibaca atau kosong.' }
    return {
      text: docxText,
      part: { text: `Isi dokumen template .docx (${file.originalname}):\n${docxText.slice(0, 24000)}` },
    }
  }
  return {
    part: {
      inlineData: {
        mimeType: file.mimetype || 'application/pdf',
        data: file.buffer.toString('base64'),
      },
    },
  }
}

app.post('/api/crm/learn-contract-template', execAgentUpload.single('file'), async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim()
    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY belum dikonfigurasi di server.' })
    }

    const rawText = typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : ''
    if (!req.file && !rawText) {
      return res.status(400).json({ error: 'Unggah file template (.md / .docx / .pdf) atau tempel teks kontrak.' })
    }

    const parts = []
    let verbatimMarkdown = ''
    if (req.file) {
      const parsedFile = fileToGeminiPart(req.file)
      if (parsedFile.error) return res.status(400).json({ error: parsedFile.error })
      parts.push(parsedFile.part)
      const lowerName = String(req.file.originalname || '').toLowerCase()
      if (lowerName.endsWith('.md') || lowerName.endsWith('.markdown') || lowerName.endsWith('.txt')) {
        verbatimMarkdown = parsedFile.text || ''
      } else if (parsedFile.text) {
        verbatimMarkdown = parsedFile.text
      }
    }
    if (rawText) {
      parts.push({ text: `Teks tambahan:\n${rawText.slice(0, 24000)}` })
      if (!verbatimMarkdown) verbatimMarkdown = rawText
    }

    parts.push({
      text: `Pelajari dokumen kontrak / perjanjian kerja sama di atas secara menyeluruh dengan mengacu pada standar legal Rinz Group berikut:
${RINZ_LEGAL_PLAYBOOK_SUMMARY}

Ekstrak metadata & seluruh pasalnya ke dalam JSON MURNI agar CRM Rinz Group dapat langsung memakainya tanpa kehilangan satu pasal pun.
Format JSON WAJIB:
{
  "summary": "Ringkasan 1 kalimat hal penting yang dipelajari dari template ini",
  "metadata": {
    "contract_number": "Nomor surat/kontrak jika tertulis di dokumen (kosongkan jika tidak ada)",
    "title": "Judul perjanjian/kontrak yang ringkas dan jelas (kosongkan jika tidak ada)",
    "start_date": "YYYY-MM-DD tanggal mulai efektif jika tertulis (kosongkan jika tidak ada)",
    "end_date": "YYYY-MM-DD tanggal berakhir jika tertulis (kosongkan jika tidak ada)",
    "monthly_ticket_quota": null,
    "monthly_hour_quota": null,
    "monthly_retainer_idr": null,
    "overage_hourly_rate_idr": null
  },
  "scope_items": "Daftar bernomor ruang lingkup & deliverables utama dari template",
  "out_of_scope_policy": "Aturan pekerjaan di luar scope / addendum",
  "rinz_responsibilities": "Daftar bernomor tanggung jawab & komitmen Pihak Pertama (Rinz Group)",
  "client_responsibilities": "Daftar bernomor tanggung jawab & hak Pihak Kedua (Klien)",
  "payment_terms": "Termin pembayaran, jadwal invoice, dan mekanisme rekonsiliasi",
  "late_payment_policy": "Aturan grace period & konsekuensi/denda/penangguhan jika terjadi keterlambatan pembayaran",
  "revenue_share_pct": 0,
  "revenue_share_basis": "gross_revenue" | "net_profit",
  "ip_ownership_mode": "client_full" | "joint_revenue_share" | "rinz_licensed",
  "nda_duration_years": 2,
  "termination_notice_days": 30,
  "custom_clauses": "Ringkasan pasal khusus lain (buyout, handover, liability cap, saksi, dll.)",
  "full_markdown": "${verbatimMarkdown ? '' : 'Transkripsi LENGKAP seluruh pasal dokumen (Pasal 1 sampai selesai) dalam format Markdown rapi tanpa meringkas atau menghapus pasal mana pun'}"
}`,
    })

    const aiText = await generateGeminiText({
      apiKey,
      model: 'gemini-2.5-flash',
      userParts: parts,
      temperature: 0.2,
      jsonMode: true,
    })

    const parsed = extractJsonObject(aiText)
    const meta = parsed.metadata && typeof parsed.metadata === 'object' ? parsed.metadata : {}
    const fullMarkdown = (verbatimMarkdown || parsed.full_markdown || '').trim()
    res.json({
      summary: parsed.summary || 'Template kontrak berhasil dipelajari lengkap dengan seluruh pasalnya.',
      metadata: {
        contract_number: typeof meta.contract_number === 'string' ? meta.contract_number.trim() : '',
        title: typeof meta.title === 'string' ? meta.title.trim() : '',
        start_date: typeof meta.start_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(meta.start_date.trim()) ? meta.start_date.trim() : '',
        end_date: typeof meta.end_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(meta.end_date.trim()) ? meta.end_date.trim() : '',
        monthly_ticket_quota: meta.monthly_ticket_quota !== null && meta.monthly_ticket_quota !== undefined && !Number.isNaN(Number(meta.monthly_ticket_quota)) ? Number(meta.monthly_ticket_quota) : null,
        monthly_hour_quota: meta.monthly_hour_quota !== null && meta.monthly_hour_quota !== undefined && !Number.isNaN(Number(meta.monthly_hour_quota)) ? Number(meta.monthly_hour_quota) : null,
        monthly_retainer_idr: meta.monthly_retainer_idr !== null && meta.monthly_retainer_idr !== undefined && !Number.isNaN(Number(meta.monthly_retainer_idr)) ? Number(meta.monthly_retainer_idr) : null,
        overage_hourly_rate_idr: meta.overage_hourly_rate_idr !== null && meta.overage_hourly_rate_idr !== undefined && !Number.isNaN(Number(meta.overage_hourly_rate_idr)) ? Number(meta.overage_hourly_rate_idr) : null,
      },
      terms: {
        scope_items: parsed.scope_items || '',
        out_of_scope_policy: parsed.out_of_scope_policy || '',
        rinz_responsibilities: parsed.rinz_responsibilities || '',
        client_responsibilities: parsed.client_responsibilities || '',
        payment_terms: parsed.payment_terms || '',
        late_payment_policy: parsed.late_payment_policy || '',
        revenue_share_pct: Number(parsed.revenue_share_pct || 0),
        revenue_share_basis: parsed.revenue_share_basis === 'net_profit' ? 'net_profit' : 'gross_revenue',
        ip_ownership_mode: ['client_full', 'joint_revenue_share', 'rinz_licensed'].includes(parsed.ip_ownership_mode)
          ? parsed.ip_ownership_mode
          : 'client_full',
        nda_duration_years: Math.max(1, Number(parsed.nda_duration_years || 2)),
        termination_notice_days: Math.max(7, Number(parsed.termination_notice_days || 30)),
        full_markdown: fullMarkdown,
      },
      custom_clauses: parsed.custom_clauses || '',
    })
  } catch (error) {
    console.error('CRM learn contract template error:', error)
    sendError(res, error, 'Gagal mempelajari template kontrak.')
  }
})

app.post('/api/crm/review-contract', execAgentUpload.single('file'), async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim()
    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY belum dikonfigurasi di server.' })
    }
    const clientName = typeof req.body?.clientName === 'string' ? req.body.clientName.trim() : 'Klien'
    let contractText = typeof req.body?.contractText === 'string' ? req.body.contractText.trim() : ''

    if (!contractText && req.body?.contract) {
      const c = typeof req.body.contract === 'string' ? JSON.parse(req.body.contract) : req.body.contract
      contractText = JSON.stringify(c, null, 2)
    }

    const parts = []
    if (req.file) {
      const parsedFile = fileToGeminiPart(req.file)
      if (parsedFile.error) return res.status(400).json({ error: parsedFile.error })
      if (parsedFile.text) {
        contractText = parsedFile.text
      } else {
        parts.push(parsedFile.part)
      }
    }

    if (!contractText && parts.length === 0) {
      return res.status(400).json({ error: 'Data kontrak atau file dokumen wajib diisi untuk audit risiko.' })
    }

    parts.push({ text: buildTabularReviewPrompt({ contractText, clientName }) })
    const aiText = await generateGeminiText({
      apiKey,
      model: 'gemini-2.5-flash',
      userParts: parts,
      temperature: 0.2,
      jsonMode: true,
    })

    const parsed = extractJsonObject(aiText)
    res.json({
      overall_risk: ['low', 'medium', 'high'].includes(parsed.overall_risk) ? parsed.overall_risk : 'medium',
      business_summary: parsed.business_summary || '',
      missing_clauses: Array.isArray(parsed.missing_clauses) ? parsed.missing_clauses : [],
      rows: Array.isArray(parsed.rows) ? parsed.rows : [],
    })
  } catch (error) {
    console.error('CRM review contract error:', error)
    sendError(res, error, 'Gagal melakukan audit risiko kontrak.')
  }
})

app.post('/api/crm/suggest-counter-clause', async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim()
    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY belum dikonfigurasi di server.' })
    }
    const { contract, clientName, sectionRef, clientMessage, proposedValue } = req.body || {}
    if (!clientMessage) {
      return res.status(400).json({ error: 'Catatan revisi klien wajib diisi.' })
    }
    const prompt = buildRevisionCounterPrompt({
      contractText: typeof contract === 'string' ? contract : JSON.stringify(contract || {}, null, 2),
      clientName,
      sectionRef,
      clientMessage,
      proposedValue,
    })
    const aiText = await generateGeminiText({
      apiKey,
      model: 'gemini-2.5-flash',
      userParts: [{ text: prompt }],
      temperature: 0.25,
      jsonMode: true,
    })
    const parsed = extractJsonObject(aiText)
    res.json({
      risk_level: ['aman', 'negosiasi', 'risiko_tinggi'].includes(parsed.risk_level)
        ? parsed.risk_level
        : 'negosiasi',
      negotiation_note: parsed.negotiation_note || '',
      suggested_reply: parsed.suggested_reply || '',
      fallback_clause: parsed.fallback_clause || '',
    })
  } catch (error) {
    console.error('CRM suggest counter clause error:', error)
    sendError(res, error, 'Gagal menyusun saran fallback clause.')
  }
})

app.post('/api/crm/autofix-contract', async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim()
    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY belum dikonfigurasi di server.' })
    }
    const { contract, clientName, legalReview } = req.body || {}
    if (!contract) {
      return res.status(400).json({ error: 'Data kontrak wajib diisi untuk perbaikan otomatis.' })
    }

    const prompt = `Kamu adalah Legal Counsel PT Rinz Group Inovasi.
Tugas: Perbaiki pasal-pasal kontrak berikut berdasarkan hasil Audit Risiko AI dan Standar Legal Playbook Rinz Group agar adil untuk kedua belah pihak dan aman secara hukum Indonesia (KUHPerdata, UU ITE, Bekasi/BANI).

STANDAR PLAYBOOK:
${RINZ_LEGAL_PLAYBOOK_SUMMARY}

KLIEN: ${clientName || 'Klien'}
DATA KONTRAK SAAT INI:
${JSON.stringify(contract, null, 2)}

HASIL AUDIT RISIKO AI:
${JSON.stringify(legalReview || {}, null, 2)}

ATURAN:
- Pertahankan angka komersial inti yang sudah disepakati (mis. persentase bagi hasil jika > 0), tetapi perbaiki celah risiko (tambah SLA Pause, Liability Cap, Force Majeure, grace period & denda keterlambatan, Mutual NDA minimal 2 tahun, kepemilikan IP yang selaras playbook, dan penyelesaian sengketa UU ITE / Bekasi / BANI).
- Bahasa Indonesia profesional, kolaboratif, tanpa em-dash.
- Kembalikan JSON MURNI dengan format WAJIB:
{
  "summary": "Ringkasan singkat 1-2 kalimat perubahan utama yang diterapkan AI",
  "changes": ["Poin perbaikan 1", "Poin perbaikan 2"],
  "contract_terms": {
    "scope_items": "Daftar bernomor ruang lingkup & deliverables",
    "out_of_scope_policy": "Aturan pekerjaan di luar scope / change request",
    "rinz_responsibilities": "Daftar bernomor tanggung jawab Rinz Group",
    "client_responsibilities": "Daftar bernomor tanggung jawab klien (termasuk klausul SLA pause bila menunggu klien)",
    "payment_terms": "Termin pembayaran & transparansi rekonsiliasi",
    "late_payment_policy": "Grace period & denda/penangguhan keterlambatan pembayaran",
    "revenue_share_pct": 0,
    "revenue_share_basis": "gross_revenue" | "net_profit",
    "ip_ownership_mode": "client_full" | "joint_revenue_share" | "rinz_licensed",
    "nda_duration_years": 2,
    "termination_notice_days": 30
  },
  "custom_clauses": "Tambahkan klausul Liability Cap, Force Majeure, Keabsahan TTD Elektronik (UU ITE), serta Domisili Hukum Bekasi/BANI secara rapi bernomor"
}`

    const aiText = await generateGeminiText({
      apiKey,
      model: 'gemini-2.5-flash',
      userParts: [{ text: prompt }],
      temperature: 0.2,
      jsonMode: true,
    })

    const parsed = extractJsonObject(aiText)
    const ct = parsed.contract_terms || {}
    const origTerms = contract.contract_terms || {}
    res.json({
      summary: parsed.summary || 'Pasal kontrak berhasil diperbarui sesuai standar Playbook Rinz Group.',
      changes: Array.isArray(parsed.changes) ? parsed.changes : [],
      contract_terms: {
        ...origTerms,
        scope_items: ct.scope_items || origTerms.scope_items || '',
        out_of_scope_policy: ct.out_of_scope_policy || origTerms.out_of_scope_policy || '',
        rinz_responsibilities: ct.rinz_responsibilities || origTerms.rinz_responsibilities || '',
        client_responsibilities: ct.client_responsibilities || origTerms.client_responsibilities || '',
        payment_terms: ct.payment_terms || origTerms.payment_terms || '',
        late_payment_policy: ct.late_payment_policy || origTerms.late_payment_policy || '',
        revenue_share_pct:
          ct.revenue_share_pct !== undefined
            ? Math.min(100, Math.max(0, Number(ct.revenue_share_pct) || 0))
            : Number(origTerms.revenue_share_pct || 0),
        revenue_share_basis: ct.revenue_share_basis === 'net_profit' ? 'net_profit' : 'gross_revenue',
        ip_ownership_mode: ['client_full', 'joint_revenue_share', 'rinz_licensed'].includes(ct.ip_ownership_mode)
          ? ct.ip_ownership_mode
          : origTerms.ip_ownership_mode || 'client_full',
        nda_duration_years: Math.max(2, Number(ct.nda_duration_years || origTerms.nda_duration_years || 2)),
        termination_notice_days: Math.max(7, Number(ct.termination_notice_days || origTerms.termination_notice_days || 30)),
      },
      custom_clauses: parsed.custom_clauses || contract.custom_clauses || '',
    })
  } catch (error) {
    console.error('CRM autofix contract error:', error)
    sendError(res, error, 'Gagal memperbaiki pasal kontrak dengan AI.')
  }
})

app.post('/api/executive-agent/learn-template', execAgentUpload.single('file'), async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim()
    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY belum dikonfigurasi di server.' })
    }

    const rawText = typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : ''
    const customName = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
    const customCategory = typeof req.body?.category === 'string' ? req.body.category.trim() : ''

    if (!req.file && !rawText) {
      return res.status(400).json({ error: 'Unggah file sample (.md / .docx / PDF / gambar) atau tempel teks dokumen.' })
    }

    let sampleFileUrl = null
    if (req.file && hasR2Config) {
      const { key } = await uploadBufferToR2({
        buffer: req.file.buffer,
        contentType: req.file.mimetype,
        originalName: req.file.originalname,
        folder: 'executive-templates'
      })
      const baseUrl = `${req.protocol}://${req.get('host')}`
      sampleFileUrl = r2Config.publicUrl
        ? `${r2Config.publicUrl}/${key}`
        : `${baseUrl}/api/media/file/${encodeURIComponent(key)}`
    }

    const parts = []
    if (req.file) {
      const parsedFile = fileToGeminiPart(req.file)
      if (parsedFile.error) return res.status(400).json({ error: parsedFile.error })
      parts.push(parsedFile.part)
    }
    if (rawText) {
      parts.push({ text: `Teks sample dokumen:\n${rawText}` })
    }
    parts.push({
      text: `Pelajari 100% dokumen sample resmi Rinz Group di atas (tata letak kop surat, font, ukuran, margin, tabel, gaya bahasa legal/resmi, penomoran surat, struktur pasal, dan blok tanda tangan).
Kembalikan JSON MURNI dengan format:
{
  "name": "${customName || 'Nama template yang deskriptif'}",
  "category": "${customCategory || 'kontrak|surat_tugas|mou|memo|sp|lainnya'}",
  "number_pattern": "pola nomor surat yang terdeteksi dari sample, mis. 001/RNZ-DIR/XII/2026",
  "style_guidelines": "Ringkasan detail aturan gaya bahasa, struktur pasal, format tanggal, dan ciri khas penulisan dokumen ini agar AI selalu meniru 100%.",
  "html_template": "HTML + inline CSS siap cetak A4 yang meniru 100% tata letak sample dokumen (gunakan placeholder jelas seperti {{NOMOR_SURAT}}, {{TANGGAL}}, {{NAMA_PIHAK}}, {{ISI_UTAMA}}, {{NOMINAL}}, {{NAMA_DIREKTUR}}). Gunakan latar putih, teks hitam tajam, rapi untuk window.print()."
}`
    })

    const aiText = await generateGeminiText({
      apiKey,
      model: 'gemini-2.5-flash',
      userParts: parts,
      temperature: 0.2,
      jsonMode: true,
    })

    const parsed = extractJsonObject(aiText)
    res.json({
      sample_file_url: sampleFileUrl,
      name: customName || parsed.name || 'Template Dokumen Resmi',
      category: customCategory || parsed.category || 'lainnya',
      number_pattern: parsed.number_pattern || '001/RNZ-DIR/XII/2026',
      style_guidelines: parsed.style_guidelines || '',
      html_template: parsed.html_template || '<div>{{ISI_UTAMA}}</div>'
    })
  } catch (error) {
    console.error('Learn template error:', error)
    sendError(res, error, 'Gagal mempelajari sample dokumen.')
  }
})

// shortcut: uses Google Translate Indonesian TTS (200-char chunks), upgrade to Google Cloud TTS if rate-limited
function splitTtsChunks(text, maxLen = 175) {
  const cleaned = String(text || '')
    .replace(/[*_`#>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned) return []
  const sentences = cleaned.split(/(?<=[.!?])\s+/)
  const chunks = []
  let current = ''
  for (const s of sentences) {
    if ((current + ' ' + s).trim().length <= maxLen) {
      current = (current + ' ' + s).trim()
    } else {
      if (current) chunks.push(current)
      if (s.length <= maxLen) {
        current = s
      } else {
        const words = s.split(' ')
        current = ''
        for (const w of words) {
          if ((current + ' ' + w).trim().length <= maxLen) {
            current = (current + ' ' + w).trim()
          } else {
            if (current) chunks.push(current)
            current = w
          }
        }
      }
    }
  }
  if (current) chunks.push(current)
  return chunks.slice(0, 8)
}

function pcm16ToWavBuffer(pcmBuf, sampleRate = 24000, numChannels = 1, bitsPerSample = 16) {
  const header = Buffer.alloc(44)
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8
  const blockAlign = (numChannels * bitsPerSample) / 8
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + pcmBuf.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20) // PCM
  header.writeUInt16LE(numChannels, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(byteRate, 28)
  header.writeUInt16LE(blockAlign, 32)
  header.writeUInt16LE(bitsPerSample, 34)
  header.write('data', 36)
  header.writeUInt32LE(pcmBuf.length, 40)
  return Buffer.concat([header, pcmBuf])
}

app.post('/api/executive-agent/tts', async (req, res) => {
  try {
    const cleaned = String(req.body?.text || '')
      .replace(/[*_`#>-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 900)
    if (!cleaned) {
      return res.status(400).json({ error: 'Teks suara kosong.' })
    }

    // Primary: Gemini 2.5 Native Studio TTS (natural expressive Indonesian via Interactions API)
    const apiKey = String(process.env.GEMINI_API_KEY || '').trim()
    if (apiKey.startsWith('AQ.')) {
      try {
        const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            model: 'gemini-2.5-flash-preview-tts',
            input: cleaned,
            response_modalities: ['audio'],
          }),
          signal: AbortSignal.timeout(15000),
        })
        if (resp.ok) {
          const data = await resp.json()
          let audioItem = null
          for (const step of data?.steps || []) {
            for (const item of step?.content || []) {
              if (item?.type === 'audio' && item?.data) {
                audioItem = item
                break
              }
            }
            if (audioItem) break
          }
          if (audioItem?.data) {
            const rawBuf = Buffer.from(audioItem.data, 'base64')
            const mime = String(audioItem.mime_type || '')
            if (mime.includes('L16') || mime.includes('pcm')) {
              const rateMatch = mime.match(/rate=(\d+)/i)
              const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000
              const wavBuf = pcm16ToWavBuffer(rawBuf, sampleRate)
              res.setHeader('Content-Type', 'audio/wav')
              res.setHeader('X-TTS-Engine', 'gemini-native')
              res.setHeader('Cache-Control', 'no-store')
              return res.send(wavBuf)
            }
            res.setHeader('Content-Type', mime || 'audio/mpeg')
            res.setHeader('X-TTS-Engine', 'gemini-native')
            res.setHeader('Cache-Control', 'no-store')
            return res.send(rawBuf)
          }
        }
      } catch (gemErr) {
        console.warn('Gemini Native TTS fallback to Google TTS:', gemErr?.message || gemErr)
      }
    }

    // Fallback: Google Indonesian TTS
    const chunks = splitTtsChunks(cleaned)
    const buffers = []
    for (const chunk of chunks) {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=id&client=tw-ob&q=${encodeURIComponent(chunk)}`
      const r = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(8000),
      })
      if (!r.ok) throw new Error(`TTS upstream HTTP ${r.status}`)
      buffers.push(Buffer.from(await r.arrayBuffer()))
    }
    res.setHeader('Content-Type', 'audio/mpeg')
    res.setHeader('X-TTS-Engine', 'google-fallback')
    res.setHeader('Cache-Control', 'no-store')
    res.send(Buffer.concat(buffers))
  } catch (error) {
    console.error('Executive TTS error:', error)
    res.status(502).json({ error: 'Gagal menghasilkan audio suara Indonesia.' })
  }
})

// ================= SUPABASE DB BACKUP, REROLL & MIGRATION HUB =================
async function requireHoldingAdmin(req, res, next) {
  try {
    const authHeader = String(req.headers.authorization || '')
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    if (!token) {
      return res.status(401).json({ error: 'Sesi login member diperlukan.' })
    }
    const sbUrl = (process.env.RINZ_SUPABASE_URL || process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '')
    const sbAnon = (process.env.RINZ_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim()
    if (!sbUrl || !sbAnon) {
      return res.status(503).json({
        error: 'RINZ_SUPABASE_URL dan RINZ_SUPABASE_ANON_KEY belum disetel di backend/.env.',
      })
    }
    const userRes = await fetch(`${sbUrl}/auth/v1/user`, {
      headers: { apikey: sbAnon, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10000),
    })
    if (!userRes.ok) {
      return res.status(401).json({ error: 'Token sesi tidak valid atau sudah kedaluwarsa.' })
    }
    const user = await userRes.json()
    if (!user?.id) {
      return res.status(401).json({ error: 'Pengguna tidak dikenali.' })
    }
    const profRes = await fetch(
      `${sbUrl}/rest/v1/employee_profiles?id=eq.${encodeURIComponent(user.id)}&select=id,name,email,app_role`,
      {
        headers: { apikey: sbAnon, Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(10000),
      }
    )
    if (!profRes.ok) {
      return res.status(403).json({ error: 'Gagal memverifikasi role member.' })
    }
    const profiles = await profRes.json()
    const profile = Array.isArray(profiles) ? profiles[0] : null
    if (!profile || profile.app_role !== 'holding_admin') {
      return res.status(403).json({ error: 'Akses khusus Holding Admin.' })
    }
    req.memberProfile = profile
    return next()
  } catch (err) {
    console.error('requireHoldingAdmin error:', err?.message || err)
    return res.status(500).json({ error: 'Gagal memeriksa autentikasi.' })
  }
}

app.get('/api/db-backup/projects', requireHoldingAdmin, (_req, res) => {
  try {
    res.json({ ok: true, projects: listBackupProjects() })
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memuat daftar database.' })
  }
})

app.post('/api/db-backup/projects', requireHoldingAdmin, (req, res) => {
  try {
    const project = upsertBackupProject(req.body || {})
    res.json({ ok: true, project })
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menyimpan database.' })
  }
})

app.delete('/api/db-backup/projects/:id', requireHoldingAdmin, (req, res) => {
  try {
    res.json({ ok: true, ...deleteBackupProject(req.params.id) })
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menghapus database.' })
  }
})

app.put('/api/db-backup/projects/:id/schedule', requireHoldingAdmin, (req, res) => {
  try {
    const project = updateProjectSchedule(req.params.id, req.body || {})
    res.json({ ok: true, project })
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memperbarui jadwal.' })
  }
})

app.post('/api/db-backup/projects/:id/test', requireHoldingAdmin, async (req, res) => {
  try {
    const result = await testProjectConnection(req.params.id)
    res.json(result)
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Koneksi gagal.' })
  }
})

app.post('/api/db-backup/test-connection', requireHoldingAdmin, async (req, res) => {
  try {
    const { supabaseUrl, serviceRoleKey } = req.body || {}
    const result = await testSupabaseConnection(supabaseUrl, serviceRoleKey)
    res.json(result)
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Koneksi gagal.' })
  }
})

app.post('/api/db-backup/projects/:id/backup', requireHoldingAdmin, async (req, res) => {
  try {
    const manifest = await runProjectBackup(req.params.id, 'manual')
    res.json({ ok: true, snapshot: manifest })
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Backup gagal.' })
  }
})

app.get('/api/db-backup/projects/:id/snapshots', requireHoldingAdmin, (req, res) => {
  try {
    res.json({ ok: true, snapshots: listBackupSnapshots(req.params.id) })
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memuat snapshot.' })
  }
})

app.get('/api/db-backup/projects/:id/snapshots/:snapshotId', requireHoldingAdmin, (req, res) => {
  try {
    res.json({ ok: true, snapshot: getSnapshotDetail(req.params.id, req.params.snapshotId) })
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Snapshot tidak ditemukan.' })
  }
})

app.delete('/api/db-backup/projects/:id/snapshots/:snapshotId', requireHoldingAdmin, (req, res) => {
  try {
    res.json({ ok: true, ...deleteBackupSnapshot(req.params.id, req.params.snapshotId) })
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menghapus snapshot.' })
  }
})

app.post('/api/db-backup/projects/:id/snapshots/:snapshotId/restore', requireHoldingAdmin, async (req, res) => {
  try {
    const { tables = null, dryRun = true } = req.body || {}
    const result = await restoreSnapshot(req.params.id, req.params.snapshotId, {
      tables: Array.isArray(tables) && tables.length ? tables : null,
      dryRun: dryRun !== false,
    })
    res.json({ ok: true, result })
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Restore gagal.' })
  }
})

app.post('/api/db-backup/projects/:id/snapshots/:snapshotId/migrate', requireHoldingAdmin, async (req, res) => {
  try {
    const { targetUrl, targetServiceKey, tables = null, dryRun = true } = req.body || {}
    const result = await migrateSnapshot(req.params.id, req.params.snapshotId, {
      targetUrl,
      targetServiceKey,
      tables: Array.isArray(tables) && tables.length ? tables : null,
      dryRun: dryRun !== false,
    })
    res.json({ ok: true, result })
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Migrasi gagal.' })
  }
})

app.listen(port, () => {
  startBackupScheduler()
  console.log(`Rinz Group backend running on http://localhost:${port}`)
})
