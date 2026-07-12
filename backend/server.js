import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import webpush from 'web-push'
import { GoogleGenAI } from '@google/genai'
import { cloudinaryConfig, createCloudinarySignature, getCloudinaryPublicConfig, hasCloudinaryConfig } from './cloudinary.js'
import { hasFirebaseConfig, missingFirebaseEnv } from './firebase.js'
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

dotenv.config()

const app = express()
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

// POST /api/notify
app.post('/api/notify', async (req, res) => {
  try {
    const { title, body, url, subscriptions } = req.body;
    if (!subscriptions || !Array.isArray(subscriptions)) {
      return res.status(400).json({ error: 'Invalid subscriptions array' });
    }

    const payload = JSON.stringify({
      title: title || 'Rinz Group',
      body: body || 'You have a new notification.',
      url: url || '/'
    });

    const sendPromises = subscriptions.map(sub => 
      webpush.sendNotification(sub, payload).catch(err => {
        console.error('Failed to send push to a subscription:', err.statusCode);
      })
    );

    await Promise.all(sendPromises);
    res.status(200).json({ success: true, count: subscriptions.length });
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

app.post('/api/assistant', async (req, res) => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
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

    const contents = chatHistory.map(msg => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.content }]
    }));
    
    contents.push({ role: 'user', parts: [{ text: userMessage }] });

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: contents,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.7,
      }
    });

    res.json({ reply: response.text });
  } catch (error) {
    console.error('Gemini API Error:', error);
    sendError(res, error, 'Failed to get AI response.');
  }
})

app.listen(port, () => {
  console.log(`Rinz Group backend running on http://localhost:${port}`)
})
