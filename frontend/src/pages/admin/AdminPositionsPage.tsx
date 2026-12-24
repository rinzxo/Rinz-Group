import { useState, useEffect, useMemo } from 'react'
import { Plus, X, ArrowCounterClockwise, Check, Trash } from '@phosphor-icons/react'
import { supabase } from '../../services/supabase'
import type { JobPosition } from '../../types/member'
import { useUI } from '../../context/UIContext'
import { CustomSelect } from '../../components/ui/CustomSelect'

type PendingSalaryEdit = {
  salary: string
  max: string
}

function parseRupiahInput(val: string): number {
  const raw = val.replace(/[^0-9]/g, '')
  return raw ? parseInt(raw, 10) : 0
}

function formatRupiahInput(val: number | string | undefined): string {
  const num = typeof val === 'number' ? val : parseRupiahInput(val || '')
  return num > 0 ? num.toLocaleString('id-ID') : ''
}

export function AdminPositionsPage() {
  const { showAlert, showConfirm } = useUI()
  const [positions, setPositions] = useState<JobPosition[]>([])
  const [pendingEdits, setPendingEdits] = useState<Record<string, PendingSalaryEdit>>({})
  const [savingIds, setSavingIds] = useState<Record<string, boolean>>({})
  const [isSavingAll, setIsSavingAll] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL')

  // New position modal state
  const [isAdding, setIsAdding] = useState(false)
  const [newPosTitle, setNewPosTitle] = useState('')
  const [newPosCategory, setNewPosCategory] = useState('')
  const [newPosSalary, setNewPosSalary] = useState('')
  const [newPosMax, setNewPosMax] = useState('')
  const [isCreatingCategory, setIsCreatingCategory] = useState(false)
  const [isAddingSubmit, setIsAddingSubmit] = useState(false)

  useEffect(() => {
    void fetchPositions()
  }, [])

  useEffect(() => {
    if (!isAdding) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsAdding(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isAdding])

  const fetchPositions = async () => {
    setIsLoading(true)
    const { data, error } = await supabase
      .from('job_positions')
      .select('*')
      .order('category')
      .order('title')
    if (error) {
      await showAlert('Gagal memuat daftar jabatan: ' + error.message, 'Error')
    } else if (data) {
      setPositions(data as JobPosition[])
    }
    setIsLoading(false)
  }

  const toggleDelegation = async (id: string, currentVal: boolean) => {
    const nextVal = !currentVal
    setPositions((prev) => prev.map((p) => (p.id === id ? { ...p, can_assign_missions: nextVal } : p)))
    const { error } = await supabase
      .from('job_positions')
      .update({ can_assign_missions: nextVal })
      .eq('id', id)
    if (error) {
      setPositions((prev) => prev.map((p) => (p.id === id ? { ...p, can_assign_missions: currentVal } : p)))
      await showAlert('Gagal mengubah hak delegasi: ' + error.message, 'Error')
    }
  }

  const handleAddPosition = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newPosTitle.trim() || !newPosCategory.trim()) return
    setIsAddingSubmit(true)

    const parsedSalary = parseRupiahInput(newPosSalary)
    const parsedMax = parseRupiahInput(newPosMax)

    const { data, error } = await supabase
      .from('job_positions')
      .insert([
        {
          title: newPosTitle.trim(),
          category: newPosCategory.trim(),
          can_assign_missions: false,
          salary_rvc: parsedSalary,
          max_rvc: parsedMax,
        },
      ])
      .select()
      .single()

    setIsAddingSubmit(false)
    if (error) {
      await showAlert('Gagal menambah jabatan: ' + error.message, 'Error')
    } else if (data) {
      setPositions((prev) => [...prev, data as JobPosition])
      setNewPosTitle('')
      setNewPosCategory('')
      setNewPosSalary('')
      setNewPosMax('')
      setIsCreatingCategory(false)
      setIsAdding(false)
    }
  }

  const handleEditChange = (id: string, field: 'salary' | 'max', value: string) => {
    const formatted = formatRupiahInput(value)
    const pos = positions.find((p) => p.id === id)
    setPendingEdits((prev) => {
      const current = prev[id] || {
        salary: formatRupiahInput(pos?.salary_rvc),
        max: formatRupiahInput(pos?.max_rvc),
      }
      return { ...prev, [id]: { ...current, [field]: formatted } }
    })
  }

  const handleResetRow = (id: string) => {
    setPendingEdits((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  const handleDeletePosition = async (pos: JobPosition) => {
    const ok = await showConfirm(
      `Hapus jabatan "${pos.title}"? Karyawan atau referensi yang memakai jabatan ini akan dilepas terlebih dahulu.`,
      'Hapus Jabatan'
    )
    if (!ok) return

    setSavingIds((prev) => ({ ...prev, [pos.id]: true }))
    try {
      await supabase.from('employee_profiles').update({ position_id: null }).eq('position_id', pos.id)
      await supabase.from('job_positions').update({ reports_to: null }).eq('reports_to', pos.id)
      const { error } = await supabase.from('job_positions').delete().eq('id', pos.id)
      if (error) throw error

      setPositions((prev) => prev.filter((p) => p.id !== pos.id))
      handleResetRow(pos.id)
    } catch (err: any) {
      await showAlert('Gagal menghapus jabatan: ' + err.message, 'Error')
    } finally {
      setSavingIds((prev) => ({ ...prev, [pos.id]: false }))
    }
  }

  const handleSaveRow = async (id: string) => {
    const edits = pendingEdits[id]
    if (!edits) return

    const parsedSalary = parseRupiahInput(edits.salary)
    const parsedMax = parseRupiahInput(edits.max)

    setSavingIds((prev) => ({ ...prev, [id]: true }))
    const { error } = await supabase
      .from('job_positions')
      .update({ salary_rvc: parsedSalary, max_rvc: parsedMax })
      .eq('id', id)
    setSavingIds((prev) => ({ ...prev, [id]: false }))

    if (error) {
      await showAlert('Gagal menyimpan skema gaji: ' + error.message, 'Error')
      return
    }

    setPositions((prev) =>
      prev.map((p) => (p.id === id ? { ...p, salary_rvc: parsedSalary, max_rvc: parsedMax } : p))
    )
    handleResetRow(id)
  }

  const handleSaveAll = async () => {
    const dirtyIds = Object.keys(pendingEdits)
    if (dirtyIds.length === 0) return

    const ok = await showConfirm(
      `Simpan perubahan gaji untuk ${dirtyIds.length} jabatan sekaligus?`,
      'Simpan Semua Perubahan'
    )
    if (!ok) return

    setIsSavingAll(true)
    const updates = dirtyIds.map((id) => {
      const edits = pendingEdits[id]
      return {
        id,
        salary_rvc: parseRupiahInput(edits.salary),
        max_rvc: parseRupiahInput(edits.max),
      }
    })

    let failed = 0
    for (const u of updates) {
      const { error } = await supabase
        .from('job_positions')
        .update({ salary_rvc: u.salary_rvc, max_rvc: u.max_rvc })
        .eq('id', u.id)
      if (error) failed++
    }

    setIsSavingAll(false)
    if (failed > 0) {
      await showAlert(`${failed} jabatan gagal disimpan. Silakan coba lagi.`, 'Sebagian Gagal')
    } else {
      setPositions((prev) =>
        prev.map((p) => {
          const found = updates.find((u) => u.id === p.id)
          return found ? { ...p, salary_rvc: found.salary_rvc, max_rvc: found.max_rvc } : p
        })
      )
      setPendingEdits({})
      await showAlert(`Berhasil menyimpan skema gaji ${updates.length} jabatan.`, 'Tersimpan')
    }
  }

  const categories = useMemo(() => {
    return positions.length > 0
      ? Array.from(new Set(positions.map((p) => p.category)))
      : ['C-Suite', 'Management', 'Operational']
  }, [positions])

  const filteredPositions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return positions.filter((p) => {
      const matchCat = selectedCategory === 'ALL' || p.category === selectedCategory
      const matchQ = !q || p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
      return matchCat && matchQ
    })
  }, [positions, selectedCategory, searchTerm])

  const groupedCategories = useMemo(() => {
    return Array.from(new Set(filteredPositions.map((p) => p.category)))
  }, [filteredPositions])

  const dirtyCount = Object.keys(pendingEdits).length
  const delegatorsCount = positions.filter((p) => p.can_assign_missions).length
  const configuredSalaryCount = positions.filter((p) => Number(p.salary_rvc || 0) > 0).length

  if (isLoading && !positions.length) {
    return (
      <div className="flex min-h-[240px] items-center justify-center text-sm text-[#4B4B52]">
        Memuat daftar jabatan dan skema gaji...
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 pb-16">
      {/* HEADER + INLINE STATS */}
      <header className="flex flex-col justify-between gap-5 border-b border-[#0B0B0D]/10 pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold text-[#4B4B52]">Panel Kontrol Organisasi</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
            Jabatan &amp; Skema Gaji
          </h1>
          <p className="mt-1 text-xs text-[#4B4B52]">
            Atur hak delegasi misi, gaji pokok, dan batas maksimal insentif (Rp) per posisi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <div>
            <p className="text-2xl font-bold tabular-nums text-[#0B0B0D]">{positions.length}</p>
            <p className="text-xs text-[#4B4B52]">Total jabatan</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-2xl font-bold tabular-nums text-[#0B0B0D]">{delegatorsCount}</p>
            <p className="text-xs text-[#4B4B52]">Boleh delegasi</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-2xl font-bold tabular-nums text-[#0B0B0D]">{configuredSalaryCount}</p>
            <p className="text-xs text-[#4B4B52]">Gaji sudah diatur</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsAdding(true)
              setNewPosCategory(categories[0] || '')
              setIsCreatingCategory(false)
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white transition-colors hover:bg-[#27272A]"
          >
            <Plus size={15} weight="bold" aria-hidden="true" />
            Tambah Jabatan
          </button>
        </div>
      </header>

      {/* FILTER & BULK SAVE BAR */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#0B0B0D]/10 bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors ${
              selectedCategory === 'ALL'
                ? 'bg-[#0B0B0D] text-white'
                : 'bg-[#F6F6F5] text-[#4B4B52] hover:text-[#0B0B0D]'
            }`}
          >
            Semua ({positions.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors ${
                selectedCategory === cat
                  ? 'bg-[#0B0B0D] text-white'
                  : 'bg-[#F6F6F5] text-[#4B4B52] hover:text-[#0B0B0D]'
              }`}
            >
              {cat} ({positions.filter((p) => p.category === cat).length})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="pos-search" className="sr-only">
            Cari jabatan
          </label>
          <input
            id="pos-search"
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama jabatan..."
            className="min-h-[38px] w-full rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs text-[#0B0B0D] placeholder:text-[#4B4B52] focus:border-[#0B0B0D] focus:bg-white sm:w-56"
          />
          {dirtyCount > 0 && (
            <button
              type="button"
              disabled={isSavingAll}
              onClick={() => void handleSaveAll()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-3.5 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-50"
            >
              <Check size={14} weight="bold" aria-hidden="true" />
              {isSavingAll ? 'Menyimpan...' : `Simpan Semua (${dirtyCount})`}
            </button>
          )}
        </div>
      </div>

      {/* SALARY TABLE PER CATEGORY */}
      {groupedCategories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#0B0B0D]/18 bg-white py-12 text-center text-sm text-[#4B4B52]">
          Tidak ada jabatan yang cocok dengan filter.
        </div>
      ) : (
        <div className="space-y-5">
          {groupedCategories.map((cat) => {
            const catPositions = filteredPositions.filter((p) => p.category === cat)
            return (
              <section
                key={cat}
                className="overflow-hidden rounded-xl border border-[#0B0B0D]/10 bg-white"
              >
                <div className="flex items-center justify-between border-b border-[#0B0B0D]/8 bg-[#F6F6F5]/70 px-5 py-3">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#0B0B0D]">{cat}</h2>
                  <span className="text-[11px] font-medium text-[#4B4B52]">
                    {catPositions.length} posisi
                  </span>
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#0B0B0D]/8 text-[11px] font-semibold uppercase tracking-wide text-[#4B4B52]">
                      <tr>
                        <th className="px-5 py-3">Jabatan</th>
                        <th className="px-4 py-3 text-center">Delegasi Misi</th>
                        <th className="px-4 py-3">Gaji Pokok (Rp)</th>
                        <th className="px-4 py-3">Batas Maks. Insentif (Rp)</th>
                        <th className="px-5 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#0B0B0D]/8">
                      {catPositions.map((pos) => {
                        const isDirty = !!pendingEdits[pos.id]
                        const isSaving = !!savingIds[pos.id]
                        const salaryVal =
                          pendingEdits[pos.id]?.salary ?? formatRupiahInput(pos.salary_rvc)
                        const maxVal =
                          pendingEdits[pos.id]?.max ?? formatRupiahInput(pos.max_rvc)

                        return (
                          <tr
                            key={pos.id}
                            className={`transition-colors ${
                              isDirty ? 'bg-[#F6F6F5]/80' : 'hover:bg-[#F6F6F5]/45'
                            }`}
                          >
                            <td className="px-5 py-3.5">
                              <p className="font-bold text-[#0B0B0D]">{pos.title}</p>
                            </td>

                            <td className="px-4 py-3.5 text-center">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={!!pos.can_assign_missions}
                                aria-label={`Delegasi misi untuk ${pos.title}`}
                                onClick={() =>
                                  void toggleDelegation(pos.id, !!pos.can_assign_missions)
                                }
                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                                  pos.can_assign_missions ? 'bg-[#0B0B0D]' : 'bg-[#0B0B0D]/15'
                                }`}
                              >
                                <span
                                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                    pos.can_assign_missions ? 'translate-x-6' : 'translate-x-1'
                                  }`}
                                />
                              </button>
                            </td>

                            <td className="px-4 py-3.5">
                              <div className="relative max-w-[210px]">
                                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-[#4B4B52]">
                                  Rp
                                </span>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  aria-label={`Gaji pokok ${pos.title}`}
                                  placeholder="0"
                                  value={salaryVal}
                                  onChange={(e) => handleEditChange(pos.id, 'salary', e.target.value)}
                                  className="min-h-[38px] w-full rounded-lg border border-[#0B0B0D]/15 bg-white py-1.5 pr-3 pl-9 text-sm font-semibold tabular-nums text-[#0B0B0D] outline-none focus:border-[#0B0B0D]"
                                />
                              </div>
                            </td>

                            <td className="px-4 py-3.5">
                              <div className="relative max-w-[210px]">
                                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-[#4B4B52]">
                                  Rp
                                </span>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  aria-label={`Batas maksimal ${pos.title}`}
                                  placeholder="Tanpa batas"
                                  value={maxVal}
                                  onChange={(e) => handleEditChange(pos.id, 'max', e.target.value)}
                                  className="min-h-[38px] w-full rounded-lg border border-[#0B0B0D]/15 bg-white py-1.5 pr-3 pl-9 text-sm font-semibold tabular-nums text-[#0B0B0D] outline-none focus:border-[#0B0B0D]"
                                />
                              </div>
                            </td>

                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                {isDirty ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleResetRow(pos.id)}
                                      title="Batalkan perubahan"
                                      aria-label={`Batalkan perubahan ${pos.title}`}
                                      className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#0B0B0D]/15 bg-white text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]"
                                    >
                                      <ArrowCounterClockwise size={14} weight="bold" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isSaving}
                                      onClick={() => void handleSaveRow(pos.id)}
                                      className="min-h-[36px] rounded-lg bg-[#0B0B0D] px-3.5 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
                                    >
                                      {isSaving ? '...' : 'Simpan'}
                                    </button>
                                  </>
                                ) : (
                                  <span className="pr-1 text-[11px] font-medium text-[#4B4B52]">
                                    Tersimpan
                                  </span>
                                )}
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => void handleDeletePosition(pos)}
                                  title="Hapus jabatan"
                                  aria-label={`Hapus jabatan ${pos.title}`}
                                  className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#0B0B0D]/12 bg-white text-[#4B4B52] transition-colors hover:border-[#991B1B]/30 hover:bg-[#FEF2F2] hover:text-[#991B1B] disabled:opacity-45"
                                >
                                  <Trash size={14} weight="bold" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="divide-y divide-[#0B0B0D]/8 md:hidden">
                  {catPositions.map((pos) => {
                    const isDirty = !!pendingEdits[pos.id]
                    const isSaving = !!savingIds[pos.id]
                    const salaryVal =
                      pendingEdits[pos.id]?.salary ?? formatRupiahInput(pos.salary_rvc)
                    const maxVal = pendingEdits[pos.id]?.max ?? formatRupiahInput(pos.max_rvc)

                    return (
                      <div key={pos.id} className="space-y-3 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-bold text-[#0B0B0D]">{pos.title}</h3>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-[11px] text-[#4B4B52]">Delegasi</span>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={!!pos.can_assign_missions}
                              aria-label={`Delegasi misi untuk ${pos.title}`}
                              onClick={() =>
                                void toggleDelegation(pos.id, !!pos.can_assign_missions)
                              }
                              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                                pos.can_assign_missions ? 'bg-[#0B0B0D]' : 'bg-[#0B0B0D]/15'
                              }`}
                            >
                              <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                  pos.can_assign_missions ? 'translate-x-6' : 'translate-x-1'
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => void handleDeletePosition(pos)}
                              aria-label={`Hapus jabatan ${pos.title}`}
                              className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[#0B0B0D]/12 bg-white text-[#4B4B52] hover:text-[#991B1B]"
                            >
                              <Trash size={14} weight="bold" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-[#4B4B52]">
                              Gaji Pokok
                            </label>
                            <div className="relative">
                              <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs font-semibold text-[#4B4B52]">
                                Rp
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                placeholder="0"
                                value={salaryVal}
                                onChange={(e) => handleEditChange(pos.id, 'salary', e.target.value)}
                                className="min-h-[40px] w-full rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] py-1.5 pr-2.5 pl-8 text-xs font-semibold tabular-nums text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-[#4B4B52]">
                              Maks. Insentif
                            </label>
                            <div className="relative">
                              <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs font-semibold text-[#4B4B52]">
                                Rp
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                placeholder="Tanpa batas"
                                value={maxVal}
                                onChange={(e) => handleEditChange(pos.id, 'max', e.target.value)}
                                className="min-h-[40px] w-full rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] py-1.5 pr-2.5 pl-8 text-xs font-semibold tabular-nums text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                              />
                            </div>
                          </div>
                        </div>

                        {isDirty && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleResetRow(pos.id)}
                              className="min-h-[38px] flex-1 rounded-lg border border-[#0B0B0D]/15 bg-white text-xs font-semibold text-[#0B0B0D]"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => void handleSaveRow(pos.id)}
                              className="min-h-[38px] flex-1 rounded-lg bg-[#0B0B0D] text-xs font-bold text-white disabled:opacity-45"
                            >
                              {isSaving ? 'Menyimpan...' : 'Simpan'}
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}

      {/* MODAL TAMBAH JABATAN */}
      {isAdding && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-pos-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <form
            onSubmit={handleAddPosition}
            className="w-full max-w-md space-y-5 rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#0B0B0D]/10 pb-3.5">
              <h2 id="add-pos-title" className="text-base font-bold text-[#0B0B0D]">
                Tambah Jabatan Baru
              </h2>
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                aria-label="Tutup modal"
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#0B0B0D]/15 text-[#0B0B0D] hover:bg-[#F6F6F5]"
              >
                <X size={16} weight="bold" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="new-pos-title" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                  Nama Jabatan
                </label>
                <input
                  id="new-pos-title"
                  required
                  type="text"
                  value={newPosTitle}
                  onChange={(e) => setNewPosTitle(e.target.value)}
                  placeholder="Contoh: Senior Backend Engineer"
                  className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                />
              </div>

              <div>
                <label htmlFor="new-pos-cat" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                  Kategori / Divisi
                </label>
                {!isCreatingCategory ? (
                  <CustomSelect
                    id="new-pos-cat"
                    required
                    value={newPosCategory}
                    onChange={(val) => {
                      if (val === '___NEW___') {
                        setIsCreatingCategory(true)
                        setNewPosCategory('')
                      } else {
                        setNewPosCategory(val)
                      }
                    }}
                    placeholder="Pilih kategori..."
                    options={[
                      ...categories.map((cat) => ({ label: cat, value: cat })),
                      { label: '+ Buat Kategori Baru...', value: '___NEW___' },
                    ]}
                  />
                ) : (
                  <div className="flex gap-2">
                    <input
                      id="new-pos-cat"
                      required
                      autoFocus
                      type="text"
                      value={newPosCategory}
                      onChange={(e) => setNewPosCategory(e.target.value)}
                      placeholder="Contoh: Marketing"
                      className="min-h-[42px] flex-1 rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setIsCreatingCategory(false)
                        setNewPosCategory(categories[0] || '')
                      }}
                      className="min-h-[42px] rounded-lg border border-[#0B0B0D]/15 bg-white px-3 text-xs font-semibold text-[#4B4B52] hover:text-[#0B0B0D]"
                    >
                      Batal
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-pos-sal" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                    Gaji Pokok (Rp)
                  </label>
                  <input
                    id="new-pos-sal"
                    type="text"
                    inputMode="numeric"
                    value={newPosSalary}
                    onChange={(e) => setNewPosSalary(formatRupiahInput(e.target.value))}
                    placeholder="0"
                    className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm font-semibold tabular-nums text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="new-pos-max" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                    Maks. Insentif (Rp)
                  </label>
                  <input
                    id="new-pos-max"
                    type="text"
                    inputMode="numeric"
                    value={newPosMax}
                    onChange={(e) => setNewPosMax(formatRupiahInput(e.target.value))}
                    placeholder="Tanpa batas"
                    className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm font-semibold tabular-nums text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2 border-t border-[#0B0B0D]/10 pt-4">
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="min-h-[42px] flex-1 rounded-lg border border-[#0B0B0D]/18 bg-white text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isAddingSubmit || !newPosTitle.trim() || !newPosCategory.trim()}
                className="min-h-[42px] flex-1 rounded-lg bg-[#0B0B0D] text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
              >
                {isAddingSubmit ? 'Menyimpan...' : 'Simpan Jabatan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
