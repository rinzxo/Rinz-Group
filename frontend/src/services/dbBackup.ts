import { Capacitor } from '@capacitor/core'
import { supabase } from './supabase'

const IS_LOCAL_HOST =
  typeof window !== 'undefined' &&
  !Capacitor.isNativePlatform() &&
  (window.location.hostname === 'localhost' || window.location.hostname.endsWith('.localhost'))
const RAW_API_BASE = (
  IS_LOCAL_HOST
    ? 'http://localhost:4000/api'
    : import.meta.env.VITE_API_BASE_URL || 'https://api.rinzgroup.biz.id/api'
).replace(/\/$/, '')
const API_PREFIX = RAW_API_BASE.endsWith('/api') ? RAW_API_BASE : `${RAW_API_BASE}/api`

export type ScheduleFrequency = 'daily' | 'weekly' | 'interval' | 'once'

export type BackupSchedule = {
  enabled: boolean
  frequency: ScheduleFrequency
  timeWib: string
  dayOfWeek: number
  intervalHours: number
  scheduledAtWib: string
  retentionCount: number
  lastRunAt: string | null
  lastRunDateWib: string | null
  lastStatus: 'ok' | 'error' | null
  lastError: string | null
  lastSnapshotId: string | null
  nextRunWib?: string | null
}

export type SnapshotSummary = {
  id: string
  project_id: string
  trigger: 'manual' | 'scheduled'
  created_at_utc: string
  created_at_wib: string
  duration_ms: number
  table_count: number
  total_rows: number
  total_bytes: number
  auth_users_count: number | null
}

export type SnapshotTableMeta = {
  file: string
  rows: number
  bytes: number
  sha256: string
  pks: string[]
  fks: string[]
}

export type SnapshotDetail = SnapshotSummary & {
  project_name: string
  supabase_url: string
  skipped_views: string[]
  tables: Record<string, SnapshotTableMeta>
  restore_order: string[]
  auth_users: { file: string; rows: number; bytes: number; sha256: string } | null
}

export type BackupProject = {
  id: string
  name: string
  supabaseUrl: string
  keyPreview: string
  schedule: BackupSchedule
  snapshotCount: number
  latestSnapshot: SnapshotSummary | null
  isRunning: boolean
  createdAt: string
  updatedAt: string
}

export type RestoreOrMigrateResult = {
  dryRun: boolean
  snapshotId: string
  targetUrl: string
  targetTableCount: number | null
  tableCount: number
  totalRows: number
  missingInTarget: string[]
  tables: { table: string; rows: number; sha256Ok?: boolean; status?: string }[]
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const token = data?.session?.access_token
  if (!token) throw new Error('Sesi login tidak ditemukan. Silakan login ulang.')

  const res = await fetch(`${API_PREFIX}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init.headers || {}),
    },
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(payload?.error || `Permintaan gagal (HTTP ${res.status}).`)
  }
  return payload as T
}

export async function fetchBackupProjects(): Promise<BackupProject[]> {
  const res = await apiFetch<{ ok: true; projects: BackupProject[] }>('/db-backup/projects')
  return res.projects
}

export async function saveBackupProject(input: {
  id?: string
  name: string
  supabaseUrl: string
  serviceRoleKey?: string
}): Promise<BackupProject> {
  const res = await apiFetch<{ ok: true; project: BackupProject }>('/db-backup/projects', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return res.project
}

export async function removeBackupProject(id: string): Promise<void> {
  await apiFetch(`/db-backup/projects/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function testBackupProjectConnection(id: string): Promise<{ ok: true; tableCount: number }> {
  return apiFetch(`/db-backup/projects/${encodeURIComponent(id)}/test`, { method: 'POST' })
}

export async function saveBackupSchedule(
  id: string,
  schedule: Partial<BackupSchedule>
): Promise<BackupProject> {
  const res = await apiFetch<{ ok: true; project: BackupProject }>(
    `/db-backup/projects/${encodeURIComponent(id)}/schedule`,
    {
      method: 'PUT',
      body: JSON.stringify(schedule),
    }
  )
  return res.project
}

export async function triggerManualBackup(id: string): Promise<SnapshotDetail> {
  const res = await apiFetch<{ ok: true; snapshot: SnapshotDetail }>(
    `/db-backup/projects/${encodeURIComponent(id)}/backup`,
    { method: 'POST' }
  )
  return res.snapshot
}

export async function fetchSnapshots(projectId: string): Promise<SnapshotSummary[]> {
  const res = await apiFetch<{ ok: true; snapshots: SnapshotSummary[] }>(
    `/db-backup/projects/${encodeURIComponent(projectId)}/snapshots`
  )
  return res.snapshots
}

export async function fetchSnapshotDetail(projectId: string, snapshotId: string): Promise<SnapshotDetail> {
  const res = await apiFetch<{ ok: true; snapshot: SnapshotDetail }>(
    `/db-backup/projects/${encodeURIComponent(projectId)}/snapshots/${encodeURIComponent(snapshotId)}`
  )
  return res.snapshot
}

export async function removeSnapshot(projectId: string, snapshotId: string): Promise<void> {
  await apiFetch(
    `/db-backup/projects/${encodeURIComponent(projectId)}/snapshots/${encodeURIComponent(snapshotId)}`,
    { method: 'DELETE' }
  )
}

export async function runSnapshotRestore(
  projectId: string,
  snapshotId: string,
  opts: { tables?: string[] | null; dryRun: boolean }
): Promise<RestoreOrMigrateResult> {
  const res = await apiFetch<{ ok: true; result: RestoreOrMigrateResult }>(
    `/db-backup/projects/${encodeURIComponent(projectId)}/snapshots/${encodeURIComponent(snapshotId)}/restore`,
    {
      method: 'POST',
      body: JSON.stringify(opts),
    }
  )
  return res.result
}

export async function runSnapshotMigrate(
  projectId: string,
  snapshotId: string,
  opts: { targetUrl: string; targetServiceKey: string; tables?: string[] | null; dryRun: boolean }
): Promise<RestoreOrMigrateResult> {
  const res = await apiFetch<{ ok: true; result: RestoreOrMigrateResult }>(
    `/db-backup/projects/${encodeURIComponent(projectId)}/snapshots/${encodeURIComponent(snapshotId)}/migrate`,
    {
      method: 'POST',
      body: JSON.stringify(opts),
    }
  )
  return res.result
}
