import crypto from 'node:crypto'
import { GoogleGenAI } from '@google/genai'

const INDONESIAN_MONTHS = {
  jan: 0, januari: 0, january: 0,
  feb: 1, februari: 1, february: 1,
  mar: 2, maret: 2, march: 2,
  apr: 3, april: 3,
  mei: 4, may: 4,
  jun: 5, juni: 5, june: 5,
  jul: 6, juli: 6, july: 6,
  agu: 7, ags: 7, agustus: 7, aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  okt: 9, oktober: 9, oct: 9, october: 9,
  nov: 10, november: 10,
  des: 11, desember: 11, dec: 11, december: 11,
}

export function buildTxHash({ occurred_at, direction, amount_idr, description, pocket_name = '' }) {
  const datePart = String(occurred_at || '').slice(0, 16)
  const normDesc = String(description || '').trim().toLowerCase().replace(/\s+/g, ' ')
  const normPocket = String(pocket_name || '').trim().toLowerCase()
  const raw = `${datePart}|${direction}|${amount_idr}|${normPocket}|${normDesc}`
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 32)
}

export function parseIndonesianAmount(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.round(Math.abs(raw))
  }
  const str = String(raw || '').trim()
  if (!str) return 0
  // Remove currency prefix, spaces, and trailing ,00 or .00 decimals
  const cleaned = str
    .replace(/rp\.?/gi, '')
    .replace(/[+\-−]/g, '')
    .replace(/\s+/g, '')
    .replace(/,\d{1,2}$/, '')
    .replace(/\.(?=\d{2}$)/, ',')
    .replace(/,\d{1,2}$/, '')
    .replace(/[.,]/g, '')
  const num = Number.parseInt(cleaned, 10)
  return Number.isFinite(num) && num > 0 ? num : 0
}

function parseDateToken(dateStr, timeStr = '') {
  const s = String(dateStr || '').trim()
  // Format 1: DD MMM YYYY (e.g. 15 Des 2026 or 02 Jan 2026)
  const mText = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/)
  if (mText) {
    const day = Number(mText[1])
    const month = INDONESIAN_MONTHS[mText[2].toLowerCase()]
    const year = Number(mText[3])
    if (month !== undefined) {
      const [hh, mm] = parseTimeToken(timeStr)
      return new Date(Date.UTC(year, month, day, hh - 7, mm, 0)).toISOString()
    }
  }
  // Format 2: DD/MM/YYYY or DD-MM-YYYY
  const mSlash = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/)
  if (mSlash) {
    const day = Number(mSlash[1])
    const month = Number(mSlash[2]) - 1
    const year = Number(mSlash[3])
    const [hh, mm] = parseTimeToken(timeStr)
    return new Date(Date.UTC(year, month, day, hh - 7, mm, 0)).toISOString()
  }
  // Format 3: YYYY-MM-DD
  const mIso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (mIso) {
    const [hh, mm] = parseTimeToken(timeStr)
    return new Date(Date.UTC(Number(mIso[1]), Number(mIso[2]) - 1, Number(mIso[3]), hh - 7, mm, 0)).toISOString()
  }
  return new Date().toISOString()
}

function parseTimeToken(timeStr) {
  const m = String(timeStr || '').match(/(\d{1,2})[:.](\d{2})/)
  if (!m) return [12, 0]
  return [Number(m[1]), Number(m[2])]
}

export function extractPocketNameFromHeader(text) {
  const patterns = [
    /(?:Nama\s+Kantong|Kantong|Pocket\s+Name|Pocket)\s*[:\-]\s*([^\n\r]+)/i,
    /Laporan\s+Kantong\s+([^\n\r]+)/i,
  ]
  for (const regex of patterns) {
    const match = text.match(regex)
    if (match?.[1]) {
      const candidate = match[1].trim().replace(/\s{2,}.*$/, '')
      if (candidate.length >= 2 && candidate.length <= 60) {
        return candidate
      }
    }
  }
  return ''
}

export function extractPeriodFromHeader(text) {
  const match = text.match(/(?:Periode|Period)\s*[:\-]\s*([^\n\r]+)/i)
  return match?.[1]?.trim() || ''
}

export function matchBusinessAsset({ pocket_name = '', description = '', counterparty = '' }, assets = []) {
  if (!Array.isArray(assets) || assets.length === 0) return null
  const pocketHay = String(pocket_name).toLowerCase()
  const fullHay = `${pocket_name} ${description} ${counterparty}`.toLowerCase()

  const buildKeywords = (asset) => {
    const list = []
    if (asset.jago_pocket_keyword) {
      asset.jago_pocket_keyword
        .split(',')
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean)
        .forEach((k) => list.push(k))
    }
    if (asset.ticker) list.push(String(asset.ticker).trim().toLowerCase())
    if (asset.name) list.push(String(asset.name).trim().toLowerCase())
    return [...new Set(list)].filter((k) => k.length >= 2)
  }

  // Priority 1: match on Bank Jago Pocket name first
  if (pocketHay) {
    for (const asset of assets) {
      const keywords = buildKeywords(asset)
      if (keywords.some((kw) => pocketHay.includes(kw))) {
        return asset.id
      }
    }
  }

  // Priority 2: match on description / counterparty
  for (const asset of assets) {
    const keywords = buildKeywords(asset)
    if (keywords.some((kw) => fullHay.includes(kw))) {
      return asset.id
    }
  }

  return null
}

function inferDirection(signChar, contextText) {
  if (signChar === '+') return 'IN'
  if (signChar === '-' || signChar === '−') return 'OUT'
  const lower = String(contextText || '').toLowerCase()
  if (/(uang masuk|terima uang|transfer masuk|masuk dari|top up|credit|kredit|refund|bunga|bagi hasil|profit)/.test(lower)) {
    return 'IN'
  }
  return 'OUT'
}

export function parseJagoStatementText(rawText, assets = []) {
  const text = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const pocketName = extractPocketNameFromHeader(text)
  const period = extractPeriodFromHeader(text)

  const lines = text
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)

  // Group lines into candidate transaction chunks starting with a date token
  const dateStartRegex = /^(\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{4}-\d{2}-\d{2})\b(.*)$/
  const chunks = []
  let current = null

  for (const line of lines) {
    if (/^(tanggal|date|rincian|detail|jumlah|amount|saldo|balance|halaman|page \d)/i.test(line)) {
      continue
    }
    const m = line.match(dateStartRegex)
    if (m) {
      if (current) chunks.push(current)
      current = { dateStr: m[1], lines: [m[2].trim()].filter(Boolean) }
    } else if (current) {
      // Stop appending footer disclaimers
      if (/^(pt bank jago|terdaftar dan diawasi|dokumen ini dibuat secara otomatis)/i.test(line)) {
        chunks.push(current)
        current = null
        continue
      }
      current.lines.push(line)
    }
  }
  if (current) chunks.push(current)

  const transactions = []
  // Match signed or Rp-prefixed amounts like "+Rp 1.500.000", "-150.000", "Rp 2.000.000,00"
  const amountRegex = /([+\-−])?\s*(?:Rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?|\d{4,}(?:[.,]\d{2})?)/g

  for (const chunk of chunks) {
    const joined = chunk.lines.join(' ').trim()
    if (!joined) continue

    const timeMatch = joined.match(/\b(\d{1,2}[:.]\d{2})(?:\s*WIB|\s*WITA|\s*WIT)?\b/i)
    const timeStr = timeMatch?.[1] || ''

    const amountMatches = [...joined.matchAll(amountRegex)].filter((m) => {
      // Skip 4-digit years like 2026 unless preceded by +/- or Rp
      const full = m[0]
      if (!m[1] && !/rp/i.test(full) && /^(19|20)\d{2}$/.test(m[2])) return false
      return true
    })

    if (amountMatches.length === 0) continue

    // Bank Jago statements typically show [Transaction Amount] followed by [Ending Balance]
    const signedMatch = amountMatches.find((m) => Boolean(m[1]))
    const primaryMatch = signedMatch || amountMatches[0]
    const balanceMatch = amountMatches.length >= 2 ? amountMatches[amountMatches.length - 1] : null

    const amount_idr = parseIndonesianAmount(primaryMatch[2])
    if (!amount_idr) continue

    const balance_after_idr =
      balanceMatch && balanceMatch !== primaryMatch
        ? parseIndonesianAmount(balanceMatch[2]) || null
        : null

    // Strip amounts & time to form a clean description
    let description = joined
      .replace(timeMatch?.[0] || '', '')
      .replace(primaryMatch[0], '')
    if (balanceMatch && balanceMatch !== primaryMatch) {
      description = description.replace(balanceMatch[0], '')
    }
    description = description.replace(/\s{2,}/g, ' ').replace(/^[\-|•:,]+|[\-|•:,]+$/g, '').trim()
    if (!description) description = 'Mutasi Bank Jago'

    const direction = inferDirection(primaryMatch[1] || '', description)
    const occurred_at = parseDateToken(chunk.dateStr, timeStr)

    // Extract inline pocket hint if mentioned in transaction line
    const inlinePocket = description.match(/(?:ke|dari)\s+kantong\s+([A-Za-z0-9\-_ ]{2,30})/i)?.[1]?.trim() || ''
    const txPocket = inlinePocket || pocketName

    const business_asset_id = matchBusinessAsset(
      { pocket_name: txPocket, description },
      assets
    )

    const tx = {
      occurred_at,
      direction,
      amount_idr,
      balance_after_idr,
      pocket_name: txPocket,
      counterparty: '',
      description,
      business_asset_id,
    }

    tx.tx_hash = buildTxHash(tx)
    transactions.push(tx)
  }

  return {
    pocket_name: pocketName,
    period,
    parser_mode: 'regex',
    transactions,
  }
}

async function parseWithGeminiFallback(rawText, assets = []) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return null

  const ai = new GoogleGenAI({ apiKey })
  const prompt = `Ekstrak seluruh transaksi mutasi rekening dari teks e-Statement PDF Bank Jago berikut ke JSON valid.
Kembalikan HANYA JSON object dengan format persis:
{
  "pocket_name": "nama kantong jika ada atau string kosong",
  "period": "periode laporan jika ada atau string kosong",
  "transactions": [
    {
      "occurred_at": "ISO 8601 timestamp (WIB +07:00)",
      "direction": "IN atau OUT",
      "amount_idr": 150000,
      "balance_after_idr": 500000,
      "pocket_name": "nama kantong terkait",
      "counterparty": "nama pengirim/penerima jika ada",
      "description": "keterangan singkat transaksi"
    }
  ]
}
Aturan ketat:
- amount_idr harus integer positif dalam Rupiah (tanpa desimal).
- direction wajib "IN" (uang masuk/terima) atau "OUT" (uang keluar/bayar/transfer keluar).
- Jangan mengarang transaksi yang tidak ada di teks.

TEKS PDF:
${String(rawText).slice(0, 30000)}`

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      temperature: 0.1,
      responseMimeType: 'application/json',
    },
  })

  const parsed = JSON.parse(response.text || '{}')
  const pocketName = String(parsed.pocket_name || '')
  const period = String(parsed.period || '')
  const rawList = Array.isArray(parsed.transactions) ? parsed.transactions : []

  const transactions = rawList
    .map((item) => {
      const direction = item.direction === 'IN' ? 'IN' : item.direction === 'OUT' ? 'OUT' : null
      const amount_idr = parseIndonesianAmount(item.amount_idr)
      if (!direction || !amount_idr) return null

      const txPocket = String(item.pocket_name || pocketName || '').trim()
      const description = String(item.description || 'Mutasi Bank Jago').trim()
      const counterparty = String(item.counterparty || '').trim()
      const occurred_at = Number.isNaN(Date.parse(item.occurred_at))
        ? new Date().toISOString()
        : new Date(item.occurred_at).toISOString()
      const balance_after_idr = item.balance_after_idr ? parseIndonesianAmount(item.balance_after_idr) : null

      const tx = {
        occurred_at,
        direction,
        amount_idr,
        balance_after_idr,
        pocket_name: txPocket,
        counterparty,
        description,
        business_asset_id: matchBusinessAsset({ pocket_name: txPocket, description, counterparty }, assets),
      }
      tx.tx_hash = buildTxHash(tx)
      return tx
    })
    .filter(Boolean)

  return {
    pocket_name: pocketName,
    period,
    parser_mode: 'gemini_fallback',
    transactions,
  }
}

export async function extractTextFromPdfBuffer(buffer) {
  const mod = await import('pdf-parse')
  // Support pdf-parse v2 (PDFParse class) and v1 (default function)
  if (typeof mod.PDFParse === 'function') {
    const parser = new mod.PDFParse({ data: buffer })
    try {
      const result = await parser.getText()
      return result?.text || ''
    } finally {
      if (typeof parser.destroy === 'function') {
        await parser.destroy()
      }
    }
  }
  const fn = mod.default || mod
  if (typeof fn === 'function') {
    const result = await fn(buffer)
    return result?.text || ''
  }
  throw new Error('Unsupported pdf-parse module export')
}

export async function parseJagoPdfBuffer(buffer, assets = []) {
  const rawText = await extractTextFromPdfBuffer(buffer)
  if (!rawText || !rawText.trim()) {
    throw new Error('File PDF kosong atau berupa gambar scan tanpa teks.')
  }

  let result = parseJagoStatementText(rawText, assets)

  if (result.transactions.length === 0) {
    // shortcut: fallback to Gemini only when deterministic regex finds 0 rows; upgrade regex if Bank Jago changes PDF table layout
    const aiResult = await parseWithGeminiFallback(rawText, assets)
    if (aiResult && aiResult.transactions.length > 0) {
      result = aiResult
    }
  }

  const total_in = result.transactions
    .filter((t) => t.direction === 'IN')
    .reduce((sum, t) => sum + t.amount_idr, 0)
  const total_out = result.transactions
    .filter((t) => t.direction === 'OUT')
    .reduce((sum, t) => sum + t.amount_idr, 0)

  return {
    ...result,
    summary: {
      count: result.transactions.length,
      total_in,
      total_out,
      net_idr: total_in - total_out,
    },
  }
}
