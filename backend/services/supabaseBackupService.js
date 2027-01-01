import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.resolve(__dirname, '../data')
const CONFIG_PATH = path.join(DATA_DIR, 'db-backup-config.json')
const BACKUPS_ROOT = path.join(DATA_DIR, 'db-backups')
const WIB_OFFSET_MS = 7 * 3600_000

const activeJobs = new Set()
let schedulerTimer = null

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  fs.mkdirSync(BACKUPS_ROOT, { recursive: true })
}

function encryptionKey() {
  const secret =
    process.env.DB_BACKUP_ENCRYPTION_SECRET ||
    process.env.RINZ_FINANCE_API_KEY ||
    'rinzgroup-db-backup-fallback-key'
  return crypto.createHash('sha256').update(secret).digest()
}

export function encryptSecret(plain) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv)
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${iv.toString('base64')}.${tag.toString('base64')}.${enc.toString('base64')}`
}

export function decryptSecret(payload) {
  const parts = String(payload || '').split('.')
  if (parts.length !== 3) throw new Error('Format kredensial terenkripsi tidak valid.')
  const [ivB64, tagB64, encB64] = parts
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    encryptionKey(),
    Buffer.from(ivB64, 'base64')
  )
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(encB64, 'base64')), decipher.final()]).toString('utf8')
}

export function maskSecret(raw) {
  const s = String(raw || '')
  if (s.length <= 12) return '••••••••'
  return `${s.slice(0, 6)}••••••${s.slice(-4)}`
}

export function validateSupabaseUrl(rawUrl) {
  let parsed
  try {
    parsed = new URL(String(rawUrl || '').trim())
  } catch {
    throw new Error('URL Supabase tidak valid.')
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('URL Supabase wajib menggunakan HTTPS.')
  }
  const host = parsed.hostname.toLowerCase()
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Host internal tidak diizinkan.')
  }
  return parsed.origin
}

function sanitizeId(raw) {
  const clean = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  if (!clean) throw new Error('ID project tidak valid.')
  return clean
}

function sanitizeSnapshotId(raw) {
  const clean = String(raw || '').trim()
  if (!/^[A-Za-z0-9T_-]{8,64}$/.test(clean) || clean.includes('..')) {
    throw new Error('Snapshot ID tidak valid.')
  }
  return clean
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex')
}

export function wibStamp(date = new Date()) {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS)
  return wib.toISOString().replace(/[:.]/g, '-').slice(0, 19) + '_WIB'
}

function wibParts(date = new Date()) {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS)
  return {
    dateStr: wib.toISOString().slice(0, 10),
    timeStr: wib.toISOString().slice(11, 16),
    dayOfWeek: wib.getUTCDay(), // 0=Minggu .. 6=Sabtu
    hour: wib.getUTCHours(),
    minute: wib.getUTCMinutes(),
  }
}

export function normalizeSchedule(input = {}) {
  const frequency = ['daily', 'weekly', 'interval', 'once'].includes(input.frequency)
    ? input.frequency
    : 'daily'
  const timeMatch = String(input.timeWib || '03:00').match(/^(\d{1,2}):(\d{2})$/)
  const hh = timeMatch ? Math.min(23, Math.max(0, Number(timeMatch[1]))) : 3
  const mm = timeMatch ? Math.min(59, Math.max(0, Number(timeMatch[2]))) : 0
  const timeWib = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
  const dayOfWeek = Math.min(6, Math.max(0, Number.isFinite(Number(input.dayOfWeek)) ? Number(input.dayOfWeek) : 0))
  const intervalHours = Math.min(168, Math.max(1, Math.round(Number(input.intervalHours) || 24)))
  const retentionCount = Math.min(60, Math.max(1, Math.round(Number(input.retentionCount) || 14)))
  const scheduledAtWib =
    frequency === 'once' && typeof input.scheduledAtWib === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input.scheduledAtWib)
      ? input.scheduledAtWib
      : ''

  return {
    enabled: Boolean(input.enabled),
    frequency,
    timeWib,
    dayOfWeek,
    intervalHours,
    scheduledAtWib,
    retentionCount,
    lastRunAt: input.lastRunAt || null,
    lastRunDateWib: input.lastRunDateWib || null,
    lastStatus: input.lastStatus || null,
    lastError: input.lastError || null,
    lastSnapshotId: input.lastSnapshotId || null,
  }
}

export function computeNextRunWib(schedule, now = new Date()) {
  if (!schedule?.enabled) return null
  const s = normalizeSchedule(schedule)
  const p = wibParts(now)
  const [hh, mm] = s.timeWib.split(':').map(Number)

  if (s.frequency === 'once') {
    if (!s.scheduledAtWib) return null
    const targetMs = Date.parse(`${s.scheduledAtWib}:00+07:00`)
    if (!Number.isFinite(targetMs) || (s.lastRunAt && Date.parse(s.lastRunAt) >= targetMs)) return null
    return `${s.scheduledAtWib.replace('T', ' ')} WIB`
  }

  if (s.frequency === 'interval') {
    const baseMs = s.lastRunAt ? Date.parse(s.lastRunAt) : now.getTime()
    const next = new Date(baseMs + s.intervalHours * 3600_000)
    const np = wibParts(next)
    return `${np.dateStr} ${np.timeStr} WIB`
  }

  if (s.frequency === 'daily') {
    const ranToday = s.lastRunDateWib === p.dateStr
    const passedToday = p.hour > hh || (p.hour === hh && p.minute >= mm)
    const addDays = ranToday || passedToday ? 1 : 0
    const target = new Date(now.getTime() + addDays * 86400_000)
    return `${wibParts(target).dateStr} ${s.timeWib} WIB`
  }

  // weekly
  let delta = (s.dayOfWeek - p.dayOfWeek + 7) % 7
  const ranToday = s.lastRunDateWib === p.dateStr
  const passedToday = p.hour > hh || (p.hour === hh && p.minute >= mm)
  if (delta === 0 && (ranToday || passedToday)) delta = 7
  const target = new Date(now.getTime() + delta * 86400_000)
  return `${wibParts(target).dateStr} ${s.timeWib} WIB`
}

export function shouldRunScheduledBackup(schedule, now = new Date()) {
  if (!schedule?.enabled) return false
  const s = normalizeSchedule(schedule)
  const p = wibParts(now)
  const [hh, mm] = s.timeWib.split(':').map(Number)

  if (s.frequency === 'once') {
    if (!s.scheduledAtWib) return false
    const targetMs = Date.parse(`${s.scheduledAtWib}:00+07:00`)
    if (!Number.isFinite(targetMs)) return false
    if (s.lastRunAt && Date.parse(s.lastRunAt) >= targetMs) return false
    return now.getTime() >= targetMs
  }

  if (s.frequency === 'interval') {
    if (!s.lastRunAt) return true
    return now.getTime() - Date.parse(s.lastRunAt) >= s.intervalHours * 3600_000
  }

  const timeReached = p.hour > hh || (p.hour === hh && p.minute >= mm)
  if (s.frequency === 'daily') {
    return timeReached && s.lastRunDateWib !== p.dateStr
  }

  if (s.frequency === 'weekly') {
    return p.dayOfWeek === s.dayOfWeek && timeReached && s.lastRunDateWib !== p.dateStr
  }

  return false
}

function readConfig() {
  ensureDirs()
  let cfg = { projects: [] }
  if (fs.existsSync(CONFIG_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'))
      if (Array.isArray(parsed?.projects)) cfg = parsed
    } catch {
      cfg = { projects: [] }
    }
  }

  // Optional auto-seed XENN from backend .env if configured and not yet registered
  const envXennUrl = process.env.BACKUP_XENN_SUPABASE_URL?.trim()
  const envXennKey = process.env.BACKUP_XENN_SERVICE_ROLE_KEY?.trim()
  if (envXennUrl && envXennKey && !cfg.projects.some((p) => p.id === 'xenn')) {
    try {
      cfg.projects.push({
        id: 'xenn',
        name: 'XENN / Xensyisme',
        supabaseUrl: validateSupabaseUrl(envXennUrl),
        serviceRoleKeyEnc: encryptSecret(envXennKey),
        keyPreview: maskSecret(envXennKey),
        schedule: normalizeSchedule({ enabled: false, frequency: 'daily', timeWib: '03:00', retentionCount: 14 }),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      writeConfig(cfg)
    } catch {
      // ignore invalid env seed
    }
  }

  return cfg
}

function writeConfig(cfg) {
  ensureDirs()
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), { mode: 0o600 })
}

function sanitizeProjectForClient(p) {
  const snapshots = listSnapshots(p.id)
  const schedule = normalizeSchedule(p.schedule)
  return {
    id: p.id,
    name: p.name,
    supabaseUrl: p.supabaseUrl,
    keyPreview: p.keyPreview || '••••••••',
    schedule: {
      ...schedule,
      nextRunWib: computeNextRunWib(schedule),
    },
    snapshotCount: snapshots.length,
    latestSnapshot: snapshots[0] || null,
    isRunning: activeJobs.has(p.id),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }
}

export function listProjects() {
  const cfg = readConfig()
  return cfg.projects.map(sanitizeProjectForClient)
}

export function upsertProject({ id, name, supabaseUrl, serviceRoleKey }) {
  const cleanName = String(name || '').trim()
  if (!cleanName) throw new Error('Nama database wajib diisi.')
  const cleanId = sanitizeId(id || cleanName)
  const cleanUrl = validateSupabaseUrl(supabaseUrl)
  const cfg = readConfig()
  const idx = cfg.projects.findIndex((p) => p.id === cleanId)
  const now = new Date().toISOString()

  if (idx >= 0) {
    const existing = cfg.projects[idx]
    const nextKey = String(serviceRoleKey || '').trim()
    cfg.projects[idx] = {
      ...existing,
      name: cleanName,
      supabaseUrl: cleanUrl,
      ...(nextKey
        ? { serviceRoleKeyEnc: encryptSecret(nextKey), keyPreview: maskSecret(nextKey) }
        : {}),
      updatedAt: now,
    }
    writeConfig(cfg)
    return sanitizeProjectForClient(cfg.projects[idx])
  }

  const rawKey = String(serviceRoleKey || '').trim()
  if (!rawKey) throw new Error('Service Role Key wajib diisi untuk project baru.')

  const created = {
    id: cleanId,
    name: cleanName,
    supabaseUrl: cleanUrl,
    serviceRoleKeyEnc: encryptSecret(rawKey),
    keyPreview: maskSecret(rawKey),
    schedule: normalizeSchedule({ enabled: false, frequency: 'daily', timeWib: '03:00', retentionCount: 14 }),
    createdAt: now,
    updatedAt: now,
  }
  cfg.projects.push(created)
  writeConfig(cfg)
  return sanitizeProjectForClient(created)
}

export function deleteProject(projectId) {
  const cleanId = sanitizeId(projectId)
  const cfg = readConfig()
  const before = cfg.projects.length
  cfg.projects = cfg.projects.filter((p) => p.id !== cleanId)
  if (cfg.projects.length === before) throw new Error('Project tidak ditemukan.')
  writeConfig(cfg)
  return { deleted: cleanId }
}

export function updateProjectSchedule(projectId, scheduleInput) {
  const cleanId = sanitizeId(projectId)
  const cfg = readConfig()
  const proj = cfg.projects.find((p) => p.id === cleanId)
  if (!proj) throw new Error('Project tidak ditemukan.')
  proj.schedule = normalizeSchedule({
    ...proj.schedule,
    ...scheduleInput,
  })
  proj.updatedAt = new Date().toISOString()
  writeConfig(cfg)
  return sanitizeProjectForClient(proj)
}

function getProjectWithKey(projectId) {
  const cleanId = sanitizeId(projectId)
  const cfg = readConfig()
  const proj = cfg.projects.find((p) => p.id === cleanId)
  if (!proj) throw new Error('Project database tidak ditemukan.')
  return {
    ...proj,
    serviceRoleKey: decryptSecret(proj.serviceRoleKeyEnc),
  }
}

function parseTableMeta(name, def) {
  const props = def?.properties || {}
  const pks = []
  const fks = new Set()
  for (const [col, spec] of Object.entries(props)) {
    const desc = String(spec?.description || '')
    if (desc.includes('<pk/>')) pks.push(col)
    const fkMatch = desc.match(/<fk\s+table='([^']+)'\s+column='([^']+)'\/>/)
    if (fkMatch && fkMatch[1] !== name) fks.add(fkMatch[1])
  }
  return { pks, fks: [...fks] }
}

export function topoSortTables(tableNames, tablesMeta) {
  const selected = new Set(tableNames)
  const visited = new Set()
  const visiting = new Set()
  const ordered = []

  function visit(name) {
    if (visited.has(name) || !selected.has(name) || visiting.has(name)) return
    visiting.add(name)
    for (const dep of tablesMeta[name]?.fks || []) {
      if (selected.has(dep)) visit(dep)
    }
    visiting.delete(name)
    visited.add(name)
    ordered.push(name)
  }

  for (const name of tableNames) visit(name)
  return ordered
}

async function fetchOpenApiSchema(url, serviceKey) {
  const res = await fetch(`${url}/rest/v1/`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    signal: AbortSignal.timeout(20000),
  })
  if (!res.ok) {
    throw new Error(`Gagal konek ke Supabase (${url}) — HTTP ${res.status}. Periksa URL & Service Role Key.`)
  }
  const spec = await res.json()
  const definitions = spec.definitions || {}
  const paths = spec.paths || {}
  const tableNames = Object.keys(definitions)
    .filter((name) => Boolean(paths[`/${name}`]?.post))
    .sort()
  const skippedViews = Object.keys(definitions)
    .filter((name) => !paths[`/${name}`]?.post)
    .sort()
  return { definitions, tableNames, skippedViews }
}

export async function testSupabaseConnection(url, serviceKey) {
  const cleanUrl = validateSupabaseUrl(url)
  const cleanKey = String(serviceKey || '').trim()
  if (!cleanKey) throw new Error('Service Role Key wajib diisi.')
  const { tableNames, skippedViews } = await fetchOpenApiSchema(cleanUrl, cleanKey)
  return {
    ok: true,
    supabaseUrl: cleanUrl,
    tableCount: tableNames.length,
    tables: tableNames,
    skippedViews,
  }
}

export async function testProjectConnection(projectId) {
  const proj = getProjectWithKey(projectId)
  return testSupabaseConnection(proj.supabaseUrl, proj.serviceRoleKey)
}

async function fetchAllRows(url, serviceKey, table, orderCol) {
  const pageSize = 1000
  const rows = []
  let offset = 0
  while (true) {
    const qs = orderCol ? `?select=*&order=${encodeURIComponent(orderCol)}.asc` : '?select=*'
    const res = await fetch(`${url}/rest/v1/${encodeURIComponent(table)}${qs}`, {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        Range: `${offset}-${offset + pageSize - 1}`,
        'Range-Unit': 'items',
      },
      signal: AbortSignal.timeout(30000),
    })
    if (!res.ok) {
      const txt = await res.text().catch(() => '')
      throw new Error(`Gagal baca tabel ${table} (HTTP ${res.status}): ${txt.slice(0, 200)}`)
    }
    const batch = await res.json()
    if (!Array.isArray(batch)) break
    rows.push(...batch)
    if (batch.length < pageSize) break
    offset += pageSize
  }
  return rows
}

async function fetchAuthUsers(url, serviceKey) {
  const users = []
  let page = 1
  while (true) {
    const res = await fetch(`${url}/auth/v1/admin/users?page=${page}&per_page=1000`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      signal: AbortSignal.timeout(25000),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const batch = Array.isArray(data?.users) ? data.users : []
    users.push(...batch)
    if (batch.length < 1000) break
    page += 1
  }
  return users
}

function pruneSnapshots(projectId, retentionCount) {
  const snaps = listSnapshots(projectId)
  if (snaps.length <= retentionCount) return
  for (const old of snaps.slice(retentionCount)) {
    const dir = path.join(BACKUPS_ROOT, projectId, old.id)
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true })
  }
}

export async function runProjectBackup(projectId, trigger = 'manual') {
  const cleanId = sanitizeId(projectId)
  if (activeJobs.has(cleanId)) {
    throw new Error('Backup untuk project ini sedang berjalan. Tunggu sampai selesai.')
  }
  activeJobs.add(cleanId)
  const startedAt = Date.now()
  try {
    const proj = getProjectWithKey(cleanId)
    const stamp = wibStamp()
    const snapshotDir = path.join(BACKUPS_ROOT, cleanId, stamp)
    const tablesDir = path.join(snapshotDir, 'tables')
    fs.mkdirSync(tablesDir, { recursive: true })

    const { definitions, tableNames, skippedViews } = await fetchOpenApiSchema(
      proj.supabaseUrl,
      proj.serviceRoleKey
    )

    const manifestTables = {}
    let totalRows = 0
    let totalBytes = 0

    for (const table of tableNames) {
      const meta = parseTableMeta(table, definitions[table])
      const orderCol = meta.pks[0] || (definitions[table]?.properties?.created_at ? 'created_at' : null)
      const rows = await fetchAllRows(proj.supabaseUrl, proj.serviceRoleKey, table, orderCol)
      const gz = zlib.gzipSync(Buffer.from(JSON.stringify(rows)), { level: 9 })
      const relFile = `tables/${table}.json.gz`
      fs.writeFileSync(path.join(snapshotDir, relFile), gz)
      manifestTables[table] = {
        file: relFile,
        rows: rows.length,
        bytes: gz.length,
        sha256: sha256(gz),
        pks: meta.pks,
        fks: meta.fks,
      }
      totalRows += rows.length
      totalBytes += gz.length
    }

    let authMeta = null
    try {
      const authUsers = await fetchAuthUsers(proj.supabaseUrl, proj.serviceRoleKey)
      const gz = zlib.gzipSync(Buffer.from(JSON.stringify(authUsers)), { level: 9 })
      fs.writeFileSync(path.join(snapshotDir, 'auth_users.json.gz'), gz)
      authMeta = {
        file: 'auth_users.json.gz',
        rows: authUsers.length,
        bytes: gz.length,
        sha256: sha256(gz),
      }
      totalBytes += gz.length
    } catch {
      authMeta = null
    }

    const durationMs = Date.now() - startedAt
    const manifest = {
      version: 1,
      id: stamp,
      project_id: cleanId,
      project_name: proj.name,
      trigger,
      created_at_utc: new Date().toISOString(),
      created_at_wib: stamp,
      duration_ms: durationMs,
      supabase_url: proj.supabaseUrl,
      table_count: tableNames.length,
      total_rows: totalRows,
      total_bytes: totalBytes,
      skipped_views: skippedViews,
      tables: manifestTables,
      auth_users: authMeta,
    }
    fs.writeFileSync(path.join(snapshotDir, 'manifest.json'), JSON.stringify(manifest, null, 2))

    // Update schedule status & prune old snapshots
    const cfg = readConfig()
    const target = cfg.projects.find((p) => p.id === cleanId)
    if (target) {
      const s = normalizeSchedule(target.schedule)
      s.lastRunAt = manifest.created_at_utc
      s.lastRunDateWib = wibParts(new Date()).dateStr
      s.lastStatus = 'ok'
      s.lastError = null
      s.lastSnapshotId = stamp
      if (trigger === 'scheduled' && s.frequency === 'once') {
        s.enabled = false
      }
      target.schedule = s
      target.updatedAt = new Date().toISOString()
      writeConfig(cfg)
      pruneSnapshots(cleanId, s.retentionCount)
    }

    return manifest
  } catch (err) {
    const cfg = readConfig()
    const target = cfg.projects.find((p) => p.id === cleanId)
    if (target) {
      target.schedule = normalizeSchedule({
        ...target.schedule,
        lastRunAt: new Date().toISOString(),
        lastStatus: 'error',
        lastError: err instanceof Error ? err.message : String(err),
      })
      writeConfig(cfg)
    }
    throw err
  } finally {
    activeJobs.delete(cleanId)
  }
}

export function listSnapshots(projectId) {
  const cleanId = sanitizeId(projectId)
  const dir = path.join(BACKUPS_ROOT, cleanId)
  if (!fs.existsSync(dir)) return []
  const entries = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory())
  const list = []
  for (const entry of entries) {
    const mPath = path.join(dir, entry.name, 'manifest.json')
    if (!fs.existsSync(mPath)) continue
    try {
      const m = JSON.parse(fs.readFileSync(mPath, 'utf8'))
      list.push({
        id: m.id || entry.name,
        project_id: cleanId,
        trigger: m.trigger || 'manual',
        created_at_utc: m.created_at_utc,
        created_at_wib: m.created_at_wib || entry.name,
        duration_ms: m.duration_ms || 0,
        table_count: m.table_count || Object.keys(m.tables || {}).length,
        total_rows: m.total_rows || 0,
        total_bytes: m.total_bytes || 0,
        auth_users_count: m.auth_users?.rows ?? null,
      })
    } catch {
      // skip corrupt manifest
    }
  }
  return list.sort((a, b) => String(b.created_at_utc || b.id).localeCompare(String(a.created_at_utc || a.id)))
}

export function getSnapshotDetail(projectId, snapshotId) {
  const cleanId = sanitizeId(projectId)
  const cleanSnap = sanitizeSnapshotId(snapshotId)
  const mPath = path.join(BACKUPS_ROOT, cleanId, cleanSnap, 'manifest.json')
  if (!fs.existsSync(mPath)) throw new Error('Snapshot tidak ditemukan.')
  const manifest = JSON.parse(fs.readFileSync(mPath, 'utf8'))
  const ordered = topoSortTables(Object.keys(manifest.tables || {}), manifest.tables || {})
  return {
    ...manifest,
    restore_order: ordered,
  }
}

export function deleteSnapshot(projectId, snapshotId) {
  const cleanId = sanitizeId(projectId)
  const cleanSnap = sanitizeSnapshotId(snapshotId)
  const dir = path.join(BACKUPS_ROOT, cleanId, cleanSnap)
  if (!fs.existsSync(dir)) throw new Error('Snapshot tidak ditemukan.')
  fs.rmSync(dir, { recursive: true, force: true })
  return { deleted: cleanSnap }
}

async function upsertBatch(url, serviceKey, table, pks, rows) {
  const qs = pks.length ? `?on_conflict=${encodeURIComponent(pks.join(','))}` : ''
  const res = await fetch(`${url}/rest/v1/${encodeURIComponent(table)}${qs}`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(rows),
    signal: AbortSignal.timeout(45000),
  })
  if (!res.ok) {
    const txt = await res.text().catch(() => '')
    throw new Error(`Gagal menulis tabel ${table} (HTTP ${res.status}): ${txt.slice(0, 300)}`)
  }
}

async function executeRestoreToTarget({
  projectId,
  snapshotId,
  targetUrl,
  targetServiceKey,
  onlyTables = null,
  dryRun = true,
  checkTargetSchema = false,
}) {
  const cleanId = sanitizeId(projectId)
  const cleanSnap = sanitizeSnapshotId(snapshotId)
  const snapDir = path.join(BACKUPS_ROOT, cleanId, cleanSnap)
  const mPath = path.join(snapDir, 'manifest.json')
  if (!fs.existsSync(mPath)) throw new Error('Snapshot tidak ditemukan.')

  const manifest = JSON.parse(fs.readFileSync(mPath, 'utf8'))
  const allNames = Object.keys(manifest.tables || {})
  let chosen = Array.isArray(onlyTables) && onlyTables.length > 0
    ? onlyTables.filter((t) => allNames.includes(t))
    : allNames

  if (Array.isArray(onlyTables) && onlyTables.length > 0) {
    const invalid = onlyTables.filter((t) => !allNames.includes(t))
    if (invalid.length) throw new Error(`Tabel tidak ada di snapshot: ${invalid.join(', ')}`)
  }

  let missingInTarget = []
  let targetTableCount = null
  if (checkTargetSchema) {
    const targetSchema = await fetchOpenApiSchema(targetUrl, targetServiceKey)
    targetTableCount = targetSchema.tableNames.length
    const targetSet = new Set(targetSchema.tableNames)
    missingInTarget = chosen.filter((t) => !targetSet.has(t))
    chosen = chosen.filter((t) => targetSet.has(t))
  }

  const ordered = topoSortTables(chosen, manifest.tables || {})
  const verified = []
  const payloads = new Map()
  let totalRows = 0

  for (const table of ordered) {
    const meta = manifest.tables[table]
    const gz = fs.readFileSync(path.join(snapDir, meta.file))
    if (sha256(gz) !== meta.sha256) {
      throw new Error(`Checksum SHA-256 tidak cocok untuk tabel ${table}! File backup mungkin korup.`)
    }
    const rows = JSON.parse(zlib.gunzipSync(gz).toString('utf8'))
    if (rows.length !== meta.rows) {
      throw new Error(`Jumlah row tabel ${table} tidak cocok (${rows.length} vs ${meta.rows}).`)
    }
    payloads.set(table, rows)
    totalRows += rows.length
    verified.push({ table, rows: rows.length, sha256Ok: true })
  }

  if (dryRun) {
    return {
      dryRun: true,
      snapshotId: cleanSnap,
      targetUrl,
      targetTableCount,
      tableCount: ordered.length,
      totalRows,
      missingInTarget,
      tables: verified,
    }
  }

  const results = []
  const batchSize = 500
  for (const table of ordered) {
    const rows = payloads.get(table) || []
    const pks = manifest.tables[table].pks || []
    for (let i = 0; i < rows.length; i += batchSize) {
      await upsertBatch(targetUrl, targetServiceKey, table, pks, rows.slice(i, i + batchSize))
    }
    results.push({ table, rows: rows.length, status: 'restored' })
  }

  return {
    dryRun: false,
    snapshotId: cleanSnap,
    targetUrl,
    targetTableCount,
    tableCount: ordered.length,
    totalRows,
    missingInTarget,
    tables: results,
  }
}

export async function restoreSnapshot(projectId, snapshotId, { tables = null, dryRun = true } = {}) {
  const proj = getProjectWithKey(projectId)
  return executeRestoreToTarget({
    projectId: proj.id,
    snapshotId,
    targetUrl: proj.supabaseUrl,
    targetServiceKey: proj.serviceRoleKey,
    onlyTables: tables,
    dryRun: Boolean(dryRun),
    checkTargetSchema: false,
  })
}

export async function migrateSnapshot(
  projectId,
  snapshotId,
  { targetUrl, targetServiceKey, tables = null, dryRun = true } = {}
) {
  const cleanTargetUrl = validateSupabaseUrl(targetUrl)
  const cleanTargetKey = String(targetServiceKey || '').trim()
  if (!cleanTargetKey) throw new Error('Target Service Role Key wajib diisi.')
  return executeRestoreToTarget({
    projectId,
    snapshotId,
    targetUrl: cleanTargetUrl,
    targetServiceKey: cleanTargetKey,
    onlyTables: tables,
    dryRun: Boolean(dryRun),
    checkTargetSchema: true,
  })
}

export function startBackupScheduler() {
  if (schedulerTimer) return
  const tick = async () => {
    try {
      const cfg = readConfig()
      const now = new Date()
      for (const proj of cfg.projects) {
        if (activeJobs.has(proj.id)) continue
        if (shouldRunScheduledBackup(proj.schedule, now)) {
          console.log(`[db-backup] Menjalankan backup terjadwal untuk ${proj.name} (${proj.id})...`)
          runProjectBackup(proj.id, 'scheduled').catch((err) => {
            console.error(`[db-backup] Backup terjadwal gagal (${proj.id}):`, err?.message || err)
          })
        }
      }
    } catch (err) {
      console.error('[db-backup] Scheduler error:', err?.message || err)
    }
  }
  schedulerTimer = setInterval(tick, 60_000)
  if (typeof schedulerTimer.unref === 'function') schedulerTimer.unref()
}
