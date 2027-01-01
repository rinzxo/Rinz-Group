import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowCounterClockwise,
  ArrowsLeftRight,
  CalendarCheck,
  CheckCircle,
  Clock,
  CloudArrowDown,
  Database,
  PlugsConnected,
  Plus,
  ShieldCheck,
  Trash,
  WarningCircle,
} from '@phosphor-icons/react'
import { useMember } from '../../context/MemberContext'
import {
  fetchBackupProjects,
  fetchSnapshotDetail,
  fetchSnapshots,
  removeBackupProject,
  removeSnapshot,
  runSnapshotMigrate,
  runSnapshotRestore,
  saveBackupProject,
  saveBackupSchedule,
  testBackupProjectConnection,
  triggerManualBackup,
  type BackupProject,
  type BackupSchedule,
  type RestoreOrMigrateResult,
  type ScheduleFrequency,
  type SnapshotDetail,
  type SnapshotSummary,
} from '../../services/dbBackup'

type TabKey = 'snapshots' | 'schedule' | 'migrate' | 'projects'

const DAY_LABELS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

function fmtBytes(bytes: number) {
  if (!bytes || bytes <= 0) return '0 KB'
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  return `${(bytes / 1024).toFixed(1)} KB`
}

function fmtWib(iso: string | null | undefined) {
  if (!iso) return 'Belum pernah'
  try {
    return (
      new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso)) + ' WIB'
    )
  } catch {
    return iso
  }
}

export function DbBackupPage() {
  const { profile } = useMember()
  const isHoldingAdmin = profile?.appRole === 'holding_admin'

  const [tab, setTab] = useState<TabKey>('snapshots')
  const [projects, setProjects] = useState<BackupProject[]>([])
  const [selectedId, setSelectedId] = useState<string>('')
  const [snapshots, setSnapshots] = useState<SnapshotSummary[]>([])
  const [selectedSnapId, setSelectedSnapId] = useState<string>('')
  const [snapDetail, setSnapDetail] = useState<SnapshotDetail | null>(null)
  const [selectedTables, setSelectedTables] = useState<string[]>([])

  const [loading, setLoading] = useState(true)
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // Reroll state
  const [restoreReport, setRestoreReport] = useState<RestoreOrMigrateResult | null>(null)
  const [rerollConfirmText, setRerollConfirmText] = useState('')

  // Schedule state
  const [schedForm, setSchedForm] = useState<BackupSchedule>({
    enabled: false,
    frequency: 'daily',
    timeWib: '03:00',
    dayOfWeek: 0,
    intervalHours: 24,
    scheduledAtWib: '',
    retentionCount: 14,
    lastRunAt: null,
    lastRunDateWib: null,
    lastStatus: null,
    lastError: null,
    lastSnapshotId: null,
  })

  // Migration state
  const [migSnapId, setMigSnapId] = useState('')
  const [migTargetUrl, setMigTargetUrl] = useState('')
  const [migTargetKey, setMigTargetKey] = useState('')
  const [migReport, setMigReport] = useState<RestoreOrMigrateResult | null>(null)
  const [migConfirmText, setMigConfirmText] = useState('')

  // Project form state
  const [projForm, setProjForm] = useState({ id: '', name: '', supabaseUrl: '', serviceRoleKey: '' })

  const activeProject = useMemo(
    () => projects.find((p) => p.id === selectedId) || projects[0] || null,
    [projects, selectedId]
  )

  const loadProjects = useCallback(async () => {
    setLoading(true)
    try {
      const list = await fetchBackupProjects()
      setProjects(list)
      setSelectedId((prev) => (prev && list.some((p) => p.id === prev) ? prev : list[0]?.id || ''))
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat daftar database.' })
    } finally {
      setLoading(false)
    }
  }, [])

  const loadSnapshots = useCallback(async (projId: string) => {
    if (!projId) {
      setSnapshots([])
      setSelectedSnapId('')
      setSnapDetail(null)
      return
    }
    try {
      const list = await fetchSnapshots(projId)
      setSnapshots(list)
      setSelectedSnapId((prev) => (prev && list.some((s) => s.id === prev) ? prev : list[0]?.id || ''))
      setMigSnapId((prev) => (prev && list.some((s) => s.id === prev) ? prev : list[0]?.id || ''))
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat snapshot.' })
    }
  }, [])

  useEffect(() => {
    if (isHoldingAdmin) void loadProjects()
  }, [isHoldingAdmin, loadProjects])

  useEffect(() => {
    if (!activeProject) return
    setSchedForm(activeProject.schedule)
    setRestoreReport(null)
    setMigReport(null)
    void loadSnapshots(activeProject.id)
  }, [activeProject, loadSnapshots])

  useEffect(() => {
    if (!activeProject || !selectedSnapId) {
      setSnapDetail(null)
      setSelectedTables([])
      return
    }
    let active = true
    void fetchSnapshotDetail(activeProject.id, selectedSnapId)
      .then((detail) => {
        if (!active) return
        setSnapDetail(detail)
        setSelectedTables([])
        setRestoreReport(null)
      })
      .catch(() => {
        if (active) setSnapDetail(null)
      })
    return () => {
      active = false
    }
  }, [activeProject, selectedSnapId])

  if (!isHoldingAdmin) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#0B0B0D]/10 bg-white p-8 text-center">
        <WarningCircle size={36} className="mx-auto text-[#0B0B0D]" />
        <h1 className="mt-3 text-lg font-bold text-[#0B0B0D]">Akses Khusus Holding Admin</h1>
        <p className="mt-1 text-xs text-[#4B4B52]">
          Panel Database Backup, Reroll &amp; Migrasi Supabase hanya dapat diakses oleh Holding Admin.
        </p>
      </div>
    )
  }

  async function handleBackupNow() {
    if (!activeProject) return
    setBusyAction('backup')
    setBanner(null)
    try {
      const snap = await triggerManualBackup(activeProject.id)
      setBanner({
        type: 'ok',
        text: `Backup selesai: ${snap.table_count} tabel, ${snap.total_rows.toLocaleString('id-ID')} rows (${fmtBytes(snap.total_bytes)}).`,
      })
      await loadProjects()
      await loadSnapshots(activeProject.id)
      setSelectedSnapId(snap.id)
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Backup gagal.' })
    } finally {
      setBusyAction(null)
    }
  }

  async function handleRestore(dryRun: boolean) {
    if (!activeProject || !selectedSnapId) return
    if (!dryRun && rerollConfirmText.trim().toUpperCase() !== 'REROLL') {
      setBanner({ type: 'err', text: 'Ketik REROLL pada kolom konfirmasi terlebih dahulu.' })
      return
    }
    setBusyAction(dryRun ? 'dry-run' : 'restore')
    setBanner(null)
    try {
      const res = await runSnapshotRestore(activeProject.id, selectedSnapId, {
        tables: selectedTables.length > 0 ? selectedTables : null,
        dryRun,
      })
      setRestoreReport(res)
      if (!dryRun) setRerollConfirmText('')
      setBanner({
        type: 'ok',
        text: dryRun
          ? `Dry-run lolos! ${res.tableCount} tabel (${res.totalRows.toLocaleString('id-ID')} rows) valid SHA-256 & siap di-reroll.`
          : `Reroll selesai! ${res.tableCount} tabel (${res.totalRows.toLocaleString('id-ID')} rows) berhasil dipulihkan ke ${activeProject.name}.`,
      })
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Restore gagal.' })
    } finally {
      setBusyAction(null)
    }
  }

  async function handleDeleteSnapshot(snapId: string) {
    if (!activeProject) return
    setBusyAction(`del-${snapId}`)
    setBanner(null)
    try {
      await removeSnapshot(activeProject.id, snapId)
      setBanner({ type: 'ok', text: `Snapshot ${snapId} dihapus.` })
      await loadProjects()
      await loadSnapshots(activeProject.id)
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus snapshot.' })
    } finally {
      setBusyAction(null)
    }
  }

  async function handleSaveSchedule(e: React.FormEvent) {
    e.preventDefault()
    if (!activeProject) return
    setBusyAction('schedule')
    setBanner(null)
    try {
      const updated = await saveBackupSchedule(activeProject.id, {
        enabled: schedForm.enabled,
        frequency: schedForm.frequency,
        timeWib: schedForm.timeWib,
        dayOfWeek: schedForm.dayOfWeek,
        intervalHours: schedForm.intervalHours,
        scheduledAtWib: schedForm.scheduledAtWib,
        retentionCount: schedForm.retentionCount,
      })
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      setBanner({
        type: 'ok',
        text: updated.schedule.enabled
          ? `Jadwal backup aktif. Run berikutnya: ${updated.schedule.nextRunWib || '-'}.`
          : 'Jadwal backup otomatis dinonaktifkan.',
      })
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan jadwal.' })
    } finally {
      setBusyAction(null)
    }
  }

  async function handleMigrate(dryRun: boolean) {
    if (!activeProject || !migSnapId) return
    if (!dryRun && migConfirmText.trim().toUpperCase() !== 'MIGRASI') {
      setBanner({ type: 'err', text: 'Ketik MIGRASI pada kolom konfirmasi terlebih dahulu.' })
      return
    }
    setBusyAction(dryRun ? 'mig-dry' : 'mig-run')
    setBanner(null)
    try {
      const res = await runSnapshotMigrate(activeProject.id, migSnapId, {
        targetUrl: migTargetUrl,
        targetServiceKey: migTargetKey,
        dryRun,
      })
      setMigReport(res)
      if (!dryRun) setMigConfirmText('')
      setBanner({
        type: 'ok',
        text: dryRun
          ? `Koneksi target OK (${res.targetTableCount} tabel di target). ${res.tableCount} tabel cocok (${res.totalRows.toLocaleString('id-ID')} rows) siap dimigrasi.`
          : `Migrasi selesai! ${res.tableCount} tabel (${res.totalRows.toLocaleString('id-ID')} rows) berhasil dipindahkan ke ${res.targetUrl}.`,
      })
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Migrasi gagal.' })
    } finally {
      setBusyAction(null)
    }
  }

  async function handleSaveProject(e: React.FormEvent) {
    e.preventDefault()
    setBusyAction('save-proj')
    setBanner(null)
    try {
      const saved = await saveBackupProject(projForm)
      setProjForm({ id: '', name: '', supabaseUrl: '', serviceRoleKey: '' })
      await loadProjects()
      setSelectedId(saved.id)
      setBanner({ type: 'ok', text: `Database "${saved.name}" tersimpan (Service Role Key terenkripsi AES-256-GCM).` })
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan database.' })
    } finally {
      setBusyAction(null)
    }
  }

  async function handleTestProject(id: string) {
    setBusyAction(`test-${id}`)
    setBanner(null)
    try {
      const res = await testBackupProjectConnection(id)
      setBanner({ type: 'ok', text: `Koneksi berhasil! Terdeteksi ${res.tableCount} tabel aktif di Supabase.` })
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Koneksi gagal.' })
    } finally {
      setBusyAction(null)
    }
  }

  async function handleDeleteProject(id: string) {
    setBusyAction(`delp-${id}`)
    setBanner(null)
    try {
      await removeBackupProject(id)
      await loadProjects()
      setBanner({ type: 'ok', text: `Project "${id}" dihapus dari daftar.` })
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus project.' })
    } finally {
      setBusyAction(null)
    }
  }

  const toggleTable = (name: string) => {
    setSelectedTables((prev) => (prev.includes(name) ? prev.filter((t) => t !== name) : [...prev, name]))
  }

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#0B0B0D]/10 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0B0B0D] text-white">
            <Database size={22} weight="bold" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#4B4B52]">RINZGROUP INFRASTRUCTURE</p>
            <h1 className="text-xl font-bold tracking-tight text-[#0B0B0D]">Database Backup, Reroll &amp; Migrasi</h1>
            <p className="mt-0.5 text-xs text-[#4B4B52]">
              Kelola snapshot Supabase Free, reroll instan per tabel/penuh, jadwal otomatis WIB, dan migrasi antar project Supabase.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {projects.length > 0 && (
            <select
              value={activeProject?.id || ''}
              onChange={(e) => setSelectedId(e.target.value)}
              className="min-h-[40px] rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs font-semibold text-[#0B0B0D]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.snapshotCount} snapshot)
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            disabled={!activeProject || busyAction === 'backup'}
            onClick={() => void handleBackupNow()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#0B0B0D] px-4 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-40"
          >
            <CloudArrowDown size={16} weight="bold" />
            {busyAction === 'backup' ? 'Membackup...' : 'Backup Sekarang'}
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {banner.type === 'ok' ? (
            <CheckCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-emerald-600" />
          ) : (
            <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-red-600" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* KPI STRIP */}
      {activeProject && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#0B0B0D]/10 bg-white p-4">
            <p className="text-[11px] font-semibold text-[#4B4B52]">Total Snapshot</p>
            <p className="mt-1 text-2xl font-bold text-[#0B0B0D]">{activeProject.snapshotCount}</p>
            <p className="mt-0.5 text-[11px] text-[#4B4B52]">Retensi maks. {activeProject.schedule.retentionCount} snapshot</p>
          </div>
          <div className="rounded-2xl border border-[#0B0B0D]/10 bg-white p-4">
            <p className="text-[11px] font-semibold text-[#4B4B52]">Snapshot Terakhir</p>
            <p className="mt-1 text-sm font-bold text-[#0B0B0D]">
              {activeProject.latestSnapshot ? fmtWib(activeProject.latestSnapshot.created_at_utc) : 'Belum ada'}
            </p>
            <p className="mt-0.5 text-[11px] text-[#4B4B52]">
              {activeProject.latestSnapshot
                ? `${activeProject.latestSnapshot.table_count} tabel · ${activeProject.latestSnapshot.total_rows.toLocaleString('id-ID')} rows`
                : 'Klik Backup Sekarang untuk mulai'}
            </p>
          </div>
          <div className="rounded-2xl border border-[#0B0B0D]/10 bg-white p-4">
            <p className="text-[11px] font-semibold text-[#4B4B52]">Auto-Backup</p>
            <p className="mt-1 text-sm font-bold text-[#0B0B0D]">
              {activeProject.schedule.enabled ? 'Aktif' : 'Nonaktif'}
            </p>
            <p className="mt-0.5 text-[11px] text-[#4B4B52]">
              {activeProject.schedule.enabled
                ? `Berikutnya: ${activeProject.schedule.nextRunWib || '-'}`
                : 'Atur di tab Jadwal Otomatis'}
            </p>
          </div>
          <div className="rounded-2xl border border-[#0B0B0D]/10 bg-white p-4">
            <p className="text-[11px] font-semibold text-[#4B4B52]">Status Terakhir</p>
            <p className="mt-1 text-sm font-bold text-[#0B0B0D]">
              {activeProject.schedule.lastStatus === 'ok'
                ? 'Sukses'
                : activeProject.schedule.lastStatus === 'error'
                  ? 'Gagal'
                  : 'Siap'}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-[#4B4B52]">
              {activeProject.schedule.lastError || activeProject.supabaseUrl}
            </p>
          </div>
        </div>
      )}

      {/* TABS */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#0B0B0D]/10 bg-white p-1.5">
        {[
          { key: 'snapshots', label: 'Snapshot & Reroll', Icon: ArrowCounterClockwise },
          { key: 'schedule', label: 'Jadwal Otomatis', Icon: CalendarCheck },
          { key: 'migrate', label: 'Migrasi Supabase', Icon: ArrowsLeftRight },
          { key: 'projects', label: 'Kelola Database', Icon: PlugsConnected },
        ].map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key as TabKey)}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 text-xs font-bold transition ${
              tab === key ? 'bg-[#0B0B0D] text-white' : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
            }`}
          >
            <Icon size={15} weight="bold" />
            {label}
          </button>
        ))}
      </div>

      {/* EMPTY PROJECT STATE */}
      {!loading && projects.length === 0 && tab !== 'projects' && (
        <div className="rounded-2xl border border-[#0B0B0D]/10 bg-white p-8 text-center">
          <Database size={32} className="mx-auto text-[#0B0B0D]" />
          <h2 className="mt-3 text-base font-bold text-[#0B0B0D]">Belum ada Database Supabase terdaftar</h2>
          <p className="mt-1 text-xs text-[#4B4B52]">
            Tambahkan URL Supabase dan Service Role Key (mis. XENN) di tab <b>Kelola Database</b> untuk mulai backup otomatis &amp; reroll.
          </p>
          <button
            type="button"
            onClick={() => setTab('projects')}
            className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0B0B0D] px-4 text-xs font-bold text-white"
          >
            <Plus size={15} weight="bold" /> Tambah Database Supabase
          </button>
        </div>
      )}

      {/* TAB 1: SNAPSHOTS & REROLL */}
      {tab === 'snapshots' && activeProject && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <div className="rounded-2xl border border-[#0B0B0D]/10 bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0B0B0D]">Riwayat Snapshot</h2>
                <span className="text-[11px] font-semibold text-[#4B4B52]">{snapshots.length} file</span>
              </div>
              {snapshots.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#4B4B52]">
                  Belum ada snapshot. Klik <b>Backup Sekarang</b> di kanan atas.
                </p>
              ) : (
                <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                  {snapshots.map((s) => {
                    const active = s.id === selectedSnapId
                    return (
                      <div
                        key={s.id}
                        onClick={() => setSelectedSnapId(s.id)}
                        className={`cursor-pointer rounded-xl border p-3 transition ${
                          active
                            ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                            : 'border-[#0B0B0D]/10 bg-[#F6F6F5] text-[#0B0B0D] hover:border-[#0B0B0D]/30'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold">{fmtWib(s.created_at_utc)}</span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                  active ? 'bg-white/15 text-white' : 'bg-white text-[#4B4B52]'
                                }`}
                              >
                                {s.trigger === 'scheduled' ? 'Auto' : 'Manual'}
                              </span>
                            </div>
                            <p className={`mt-1 text-[11px] ${active ? 'text-white/75' : 'text-[#4B4B52]'}`}>
                              {s.table_count} tabel · {s.total_rows.toLocaleString('id-ID')} rows · {fmtBytes(s.total_bytes)}
                            </p>
                          </div>
                          <button
                            type="button"
                            title="Hapus snapshot"
                            disabled={busyAction === `del-${s.id}`}
                            onClick={(e) => {
                              e.stopPropagation()
                              void handleDeleteSnapshot(s.id)
                            }}
                            className={`rounded-lg p-1.5 transition ${
                              active ? 'text-white/70 hover:bg-white/15 hover:text-white' : 'text-[#4B4B52] hover:bg-white hover:text-red-600'
                            }`}
                          >
                            <Trash size={14} />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            {snapDetail ? (
              <div className="rounded-2xl border border-[#0B0B0D]/10 bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0B0B0D]/10 pb-3">
                  <div>
                    <h2 className="text-sm font-bold text-[#0B0B0D]">Detail &amp; Reroll Snapshot</h2>
                    <p className="text-[11px] text-[#4B4B52]">
                      ID: <code className="font-mono">{snapDetail.id}</code> · {snapDetail.table_count} tabel ·{' '}
                      {snapDetail.total_rows.toLocaleString('id-ID')} rows
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedTables([])}
                      className="rounded-lg border border-[#0B0B0D]/15 px-2.5 py-1 text-[11px] font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                    >
                      Pilih Semua ({snapDetail.table_count})
                    </button>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-[11px] font-semibold text-[#4B4B52]">
                    {selectedTables.length === 0
                      ? 'Mode: Reroll SEMUA tabel (klik tabel di bawah jika hanya ingin reroll tabel tertentu)'
                      : `Mode: Reroll ${selectedTables.length} tabel terpilih`}
                  </p>
                  <div className="grid max-h-60 grid-cols-2 gap-1.5 overflow-y-auto rounded-xl border border-[#0B0B0D]/10 bg-[#F6F6F5] p-2.5 sm:grid-cols-3">
                    {snapDetail.restore_order.map((tbl) => {
                      const meta = snapDetail.tables[tbl]
                      const checked = selectedTables.includes(tbl)
                      return (
                        <label
                          key={tbl}
                          className={`flex cursor-pointer items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] transition ${
                            checked
                              ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                              : 'border-transparent bg-white text-[#0B0B0D] hover:border-[#0B0B0D]/20'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleTable(tbl)}
                              className="accent-[#0B0B0D]"
                            />
                            <span className="truncate font-mono">{tbl}</span>
                          </span>
                          <span className={`shrink-0 text-[10px] ${checked ? 'text-white/75' : 'text-[#4B4B52]'}`}>
                            {meta?.rows ?? 0}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-[#0B0B0D]/10 bg-[#F6F6F5] p-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleRestore(true)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#0B0B0D]/20 bg-white px-3.5 text-xs font-bold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white disabled:opacity-40"
                    >
                      <ShieldCheck size={15} weight="bold" />
                      {busyAction === 'dry-run' ? 'Memeriksa...' : 'Cek Integritas (Dry-Run)'}
                    </button>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      value={rerollConfirmText}
                      onChange={(e) => setRerollConfirmText(e.target.value)}
                      placeholder="Ketik REROLL untuk konfirmasi"
                      className="min-h-[38px] flex-1 rounded-xl border border-[#0B0B0D]/15 bg-white px-3 text-xs text-[#0B0B0D]"
                    />
                    <button
                      type="button"
                      disabled={busyAction !== null || rerollConfirmText.trim().toUpperCase() !== 'REROLL'}
                      onClick={() => void handleRestore(false)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-40"
                    >
                      <ArrowCounterClockwise size={15} weight="bold" />
                      {busyAction === 'restore' ? 'Menjalankan Reroll...' : 'Jalankan Reroll'}
                    </button>
                  </div>
                </div>

                {restoreReport && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
                    <p className="font-bold">
                      {restoreReport.dryRun ? 'Hasil Dry-Run (Aman)' : 'Hasil Reroll Selesai'} — {restoreReport.tableCount}{' '}
                      tabel, {restoreReport.totalRows.toLocaleString('id-ID')} rows
                    </p>
                    <p className="mt-1 text-[11px] text-emerald-800">
                      Urutan FK terverifikasi &amp; SHA-256 valid pada seluruh file snapshot.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-[#0B0B0D]/10 bg-white p-8 text-center text-xs text-[#4B4B52]">
                Pilih salah satu snapshot di sebelah kiri untuk melihat isi tabel dan melakukan reroll.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SCHEDULE */}
      {tab === 'schedule' && activeProject && (
        <form onSubmit={handleSaveSchedule} className="max-w-2xl space-y-5 rounded-2xl border border-[#0B0B0D]/10 bg-white p-6">
          <div className="flex items-center justify-between gap-3 border-b border-[#0B0B0D]/10 pb-4">
            <div>
              <h2 className="text-sm font-bold text-[#0B0B0D]">Jadwal Backup Otomatis (WIB)</h2>
              <p className="text-xs text-[#4B4B52]">Server RINZGROUP akan otomatis membuat snapshot sesuai jadwal berikut.</p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#0B0B0D]">
              <input
                type="checkbox"
                checked={schedForm.enabled}
                onChange={(e) => setSchedForm((f) => ({ ...f, enabled: e.target.checked }))}
                className="h-4 w-4 accent-[#0B0B0D]"
              />
              Aktifkan
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0B0B0D]">Frekuensi</label>
              <select
                value={schedForm.frequency}
                onChange={(e) => setSchedForm((f) => ({ ...f, frequency: e.target.value as ScheduleFrequency }))}
                className="min-h-[40px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs font-semibold text-[#0B0B0D]"
              >
                <option value="daily">Harian (Setiap Hari)</option>
                <option value="weekly">Mingguan (Pilih Hari)</option>
                <option value="interval">Interval (Setiap N Jam)</option>
                <option value="once">Waktu Tertentu (Sekali Jalan)</option>
              </select>
            </div>

            {(schedForm.frequency === 'daily' || schedForm.frequency === 'weekly') && (
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B0B0D]">Jam Eksekusi (WIB)</label>
                <input
                  type="time"
                  value={schedForm.timeWib}
                  onChange={(e) => setSchedForm((f) => ({ ...f, timeWib: e.target.value }))}
                  className="min-h-[40px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs font-semibold text-[#0B0B0D]"
                />
              </div>
            )}

            {schedForm.frequency === 'weekly' && (
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B0B0D]">Hari (WIB)</label>
                <select
                  value={schedForm.dayOfWeek}
                  onChange={(e) => setSchedForm((f) => ({ ...f, dayOfWeek: Number(e.target.value) }))}
                  className="min-h-[40px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs font-semibold text-[#0B0B0D]"
                >
                  {DAY_LABELS.map((day, i) => (
                    <option key={day} value={i}>
                      {day}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {schedForm.frequency === 'interval' && (
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B0B0D]">Setiap Berapa Jam (1–168)</label>
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={schedForm.intervalHours}
                  onChange={(e) => setSchedForm((f) => ({ ...f, intervalHours: Number(e.target.value) || 6 }))}
                  className="min-h-[40px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs font-semibold text-[#0B0B0D]"
                />
              </div>
            )}

            {schedForm.frequency === 'once' && (
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0B0B0D]">Tanggal &amp; Jam Spesifik (WIB)</label>
                <input
                  type="datetime-local"
                  value={schedForm.scheduledAtWib}
                  onChange={(e) => setSchedForm((f) => ({ ...f, scheduledAtWib: e.target.value }))}
                  className="min-h-[40px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs font-semibold text-[#0B0B0D]"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold text-[#0B0B0D]">Simpan Maksimal Berapa Snapshot</label>
              <input
                type="number"
                min={1}
                max={60}
                value={schedForm.retentionCount}
                onChange={(e) => setSchedForm((f) => ({ ...f, retentionCount: Number(e.target.value) || 14 }))}
                className="min-h-[40px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs font-semibold text-[#0B0B0D]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#0B0B0D]/10 bg-[#F6F6F5] p-3 text-xs text-[#4B4B52]">
            <span className="inline-flex items-center gap-1.5">
              <Clock size={15} />
              Run terakhir: <b className="text-[#0B0B0D]">{fmtWib(activeProject.schedule.lastRunAt)}</b>
            </span>
            <span>
              Berikutnya: <b className="text-[#0B0B0D]">{activeProject.schedule.nextRunWib || 'Nonaktif'}</b>
            </span>
          </div>

          <button
            type="submit"
            disabled={busyAction === 'schedule'}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0B0B0D] px-5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-40"
          >
            <CalendarCheck size={16} weight="bold" />
            {busyAction === 'schedule' ? 'Menyimpan...' : 'Simpan Jadwal Otomatis'}
          </button>
        </form>
      )}

      {/* TAB 3: MIGRATE TO ANOTHER SUPABASE */}
      {tab === 'migrate' && activeProject && (
        <div className="max-w-2xl space-y-5 rounded-2xl border border-[#0B0B0D]/10 bg-white p-6">
          <div className="border-b border-[#0B0B0D]/10 pb-3">
            <h2 className="text-sm font-bold text-[#0B0B0D]">Migrasi ke Database Supabase Lain</h2>
            <p className="mt-0.5 text-xs text-[#4B4B52]">
              Pindahkan data snapshot dari <b>{activeProject.name}</b> ke project Supabase baru (sesama Supabase). Pastikan migrasi tabel/skema SQL sudah dijalankan di Supabase tujuan terlebih dahulu.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0B0B0D]">Pilih Snapshot Sumber</label>
              <select
                value={migSnapId}
                onChange={(e) => setMigSnapId(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs font-semibold text-[#0B0B0D]"
              >
                {snapshots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {fmtWib(s.created_at_utc)} — {s.table_count} tabel ({s.total_rows.toLocaleString('id-ID')} rows)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0B0B0D]">Target Supabase URL</label>
              <input
                type="url"
                value={migTargetUrl}
                onChange={(e) => setMigTargetUrl(e.target.value)}
                placeholder="https://project-baru.supabase.co"
                className="min-h-[40px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs text-[#0B0B0D]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0B0B0D]">Target Service Role Key</label>
              <input
                type="password"
                value={migTargetKey}
                onChange={(e) => setMigTargetKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIs..."
                className="min-h-[40px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs text-[#0B0B0D]"
              />
              <p className="mt-1 text-[11px] text-[#4B4B52]">Key tujuan hanya dipakai sekali untuk proses migrasi dan tidak disimpan ke server.</p>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-[#0B0B0D]/10 bg-[#F6F6F5] p-4">
            <button
              type="button"
              disabled={!migSnapId || !migTargetUrl || !migTargetKey || busyAction !== null}
              onClick={() => void handleMigrate(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#0B0B0D]/20 bg-white px-4 text-xs font-bold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white disabled:opacity-40"
            >
              <ShieldCheck size={15} weight="bold" />
              {busyAction === 'mig-dry' ? 'Mengecek Target...' : '1. Cek Koneksi & Kecocokan Tabel (Dry-Run)'}
            </button>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                value={migConfirmText}
                onChange={(e) => setMigConfirmText(e.target.value)}
                placeholder="Ketik MIGRASI untuk konfirmasi"
                className="min-h-[38px] flex-1 rounded-xl border border-[#0B0B0D]/15 bg-white px-3 text-xs text-[#0B0B0D]"
              />
              <button
                type="button"
                disabled={
                  !migSnapId ||
                  !migTargetUrl ||
                  !migTargetKey ||
                  busyAction !== null ||
                  migConfirmText.trim().toUpperCase() !== 'MIGRASI'
                }
                onClick={() => void handleMigrate(false)}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-40"
              >
                <ArrowsLeftRight size={15} weight="bold" />
                {busyAction === 'mig-run' ? 'Memigrasi Data...' : '2. Jalankan Migrasi'}
              </button>
            </div>
          </div>

          {migReport && (
            <div className="space-y-2 rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] p-4 text-xs">
              <p className="font-bold text-[#0B0B0D]">
                {migReport.dryRun ? 'Hasil Cek Target Supabase' : 'Migrasi Selesai'} — {migReport.tableCount} tabel cocok (
                {migReport.totalRows.toLocaleString('id-ID')} rows)
              </p>
              {migReport.missingInTarget.length > 0 && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                  <b>{migReport.missingInTarget.length} tabel belum ada di Supabase target</b> (jalankan migrasi SQL schema dulu di target):{' '}
                  <span className="font-mono">{migReport.missingInTarget.join(', ')}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: MANAGE PROJECTS */}
      {tab === 'projects' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form onSubmit={handleSaveProject} className="space-y-3 rounded-2xl border border-[#0B0B0D]/10 bg-white p-5 lg:col-span-5">
            <h2 className="text-sm font-bold text-[#0B0B0D]">Tambah / Perbarui Database Supabase</h2>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0B0B0D]">Nama Project</label>
              <input
                required
                value={projForm.name}
                onChange={(e) => setProjForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Contoh: XENN / Xensyisme"
                className="min-h-[38px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs text-[#0B0B0D]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0B0B0D]">ID Singkat (opsional)</label>
              <input
                value={projForm.id}
                onChange={(e) => setProjForm((f) => ({ ...f, id: e.target.value }))}
                placeholder="xenn"
                className="min-h-[38px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs text-[#0B0B0D]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0B0B0D]">Supabase URL</label>
              <input
                required
                type="url"
                value={projForm.supabaseUrl}
                onChange={(e) => setProjForm((f) => ({ ...f, supabaseUrl: e.target.value }))}
                placeholder="https://xxxx.supabase.co"
                className="min-h-[38px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs text-[#0B0B0D]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0B0B0D]">Service Role Key</label>
              <input
                type="password"
                value={projForm.serviceRoleKey}
                onChange={(e) => setProjForm((f) => ({ ...f, serviceRoleKey: e.target.value }))}
                placeholder="Kosongkan jika hanya update nama/URL"
                className="min-h-[38px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs text-[#0B0B0D]"
              />
            </div>
            <button
              type="submit"
              disabled={busyAction === 'save-proj'}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-40"
            >
              <Plus size={15} weight="bold" />
              {busyAction === 'save-proj' ? 'Menyimpan...' : 'Simpan Database'}
            </button>
          </form>

          <div className="space-y-3 rounded-2xl border border-[#0B0B0D]/10 bg-white p-5 lg:col-span-7">
            <h2 className="text-sm font-bold text-[#0B0B0D]">Database Terdaftar ({projects.length})</h2>
            {projects.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#4B4B52]">Belum ada project terdaftar.</p>
            ) : (
              <div className="space-y-2.5">
                {projects.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-col gap-2 rounded-xl border border-[#0B0B0D]/10 bg-[#F6F6F5] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0B0B0D]">
                        {p.name} <span className="font-mono text-[10px] text-[#4B4B52]">({p.id})</span>
                      </p>
                      <p className="truncate text-[11px] text-[#4B4B52]">{p.supabaseUrl}</p>
                      <p className="text-[10px] text-[#4B4B52]">Key: {p.keyPreview} · {p.snapshotCount} snapshot</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyAction === `test-${p.id}`}
                        onClick={() => void handleTestProject(p.id)}
                        className="rounded-lg border border-[#0B0B0D]/15 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white"
                      >
                        {busyAction === `test-${p.id}` ? 'Cek...' : 'Tes Koneksi'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setProjForm({ id: p.id, name: p.name, supabaseUrl: p.supabaseUrl, serviceRoleKey: '' })
                        }
                        className="rounded-lg border border-[#0B0B0D]/15 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === `delp-${p.id}`}
                        onClick={() => void handleDeleteProject(p.id)}
                        className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                        title="Hapus project"
                      >
                        <Trash size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
