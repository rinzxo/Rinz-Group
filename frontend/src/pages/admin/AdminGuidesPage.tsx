import { useState, useEffect } from 'react'
import { Plus, Trash } from '@phosphor-icons/react'
import { supabase } from '../../services/supabase'
import type { PositionGuide, JobPosition } from '../../types/member'
import { useUI } from '../../context/UIContext'
import { CustomSelect } from '../../components/ui/CustomSelect'

export function AdminGuidesPage() {
  const { showAlert, showConfirm } = useUI()
  const [positions, setPositions] = useState<JobPosition[]>([])
  const [selectedPositionId, setSelectedPositionId] = useState<string>('')

  const [guides, setGuides] = useState<PositionGuide[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [isCreating, setIsCreating] = useState(false)
  const [newGuide, setNewGuide] = useState({ title: '', content: '', order_idx: 0 })

  useEffect(() => {
    void fetchPositions()
  }, [])

  useEffect(() => {
    if (selectedPositionId) {
      void fetchGuides(selectedPositionId)
    } else {
      setGuides([])
    }
  }, [selectedPositionId])

  const fetchPositions = async () => {
    const { data } = await supabase
      .from('job_positions')
      .select('*')
      .order('category')
      .order('title')
    if (data) {
      setPositions(data)
      if (data.length > 0) setSelectedPositionId(data[0].id)
    }
    setIsLoading(false)
  }

  const fetchGuides = async (posId: string) => {
    setIsLoading(true)
    const { data } = await supabase
      .from('position_guides')
      .select('*')
      .eq('position_id', posId)
      .order('order_idx')
    if (data) setGuides(data as PositionGuide[])
    setIsLoading(false)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedPositionId) return

    setIsLoading(true)
    const { error } = await supabase.from('position_guides').insert([
      {
        position_id: selectedPositionId,
        title: newGuide.title,
        content: newGuide.content,
        order_idx: newGuide.order_idx,
      },
    ])

    if (error) {
      await showAlert('Gagal membuat panduan: ' + error.message, 'Error')
    } else {
      setIsCreating(false)
      setNewGuide({ title: '', content: '', order_idx: guides.length + 1 })
      await fetchGuides(selectedPositionId)
    }
    setIsLoading(false)
  }

  const handleDelete = async (id: string) => {
    const ok = await showConfirm('Hapus panduan jabatan ini?', 'Hapus Panduan')
    if (!ok) return
    await supabase.from('position_guides').delete().eq('id', id)
    setGuides((prev) => prev.filter((g) => g.id !== id))
  }

  if (isLoading && !positions.length) {
    return (
      <div className="flex min-h-[240px] items-center justify-center text-sm text-[#4B4B52]">
        Memuat panduan jabatan...
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 pb-16">
      <header className="border-b border-[#0B0B0D]/10 pb-6">
        <p className="text-xs font-semibold text-[#4B4B52]">Panel Kontrol Organisasi</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
          Panduan Jabatan (SOP)
        </h1>
        <p className="mt-1 text-xs text-[#4B4B52]">
          Kelola panduan kerja dan SOP tambahan untuk masing-masing posisi di perusahaan.
        </p>
      </header>

      <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-6">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex-1 max-w-md">
            <label htmlFor="guide-pos" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
              Pilih Jabatan
            </label>
            <CustomSelect
              id="guide-pos"
              value={selectedPositionId}
              onChange={(val) => setSelectedPositionId(val)}
              placeholder="Pilih jabatan..."
              options={positions.map((pos) => ({
                value: pos.id,
                label: pos.title,
                sublabel: pos.category,
              }))}
            />
          </div>

          {selectedPositionId && (
            <button
              type="button"
              onClick={() => setIsCreating(!isCreating)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A]"
            >
              <Plus size={14} weight="bold" aria-hidden="true" />
              {isCreating ? 'Tutup Form' : 'Tambah Panduan'}
            </button>
          )}
        </div>

        {isCreating && selectedPositionId && (
          <form
            onSubmit={handleCreate}
            className="mb-6 space-y-4 rounded-xl border border-[#0B0B0D]/15 bg-[#F6F6F5] p-5"
          >
            <div>
              <label htmlFor="g-title" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Judul Panduan
              </label>
              <input
                id="g-title"
                required
                type="text"
                value={newGuide.title}
                onChange={(e) => setNewGuide({ ...newGuide, title: e.target.value })}
                placeholder="Contoh: Checklist Operasional Harian"
                className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3.5 text-sm text-[#0B0B0D] focus:border-[#0B0B0D]"
              />
            </div>
            <div>
              <label htmlFor="g-content" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Isi Panduan / Langkah SOP
              </label>
              <textarea
                id="g-content"
                required
                rows={5}
                value={newGuide.content}
                onChange={(e) => setNewGuide({ ...newGuide, content: e.target.value })}
                placeholder="Tulis isi panduan di sini..."
                className="w-full rounded-lg border border-[#0B0B0D]/18 bg-white p-3.5 text-sm text-[#0B0B0D] focus:border-[#0B0B0D]"
              />
            </div>
            <div className="max-w-[160px]">
              <label htmlFor="g-order" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Urutan (Order)
              </label>
              <input
                id="g-order"
                required
                type="number"
                value={newGuide.order_idx}
                onChange={(e) =>
                  setNewGuide({ ...newGuide, order_idx: parseInt(e.target.value, 10) || 0 })
                }
                className="min-h-[40px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3.5 text-sm font-semibold tabular-nums text-[#0B0B0D]"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="min-h-[40px] rounded-lg border border-[#0B0B0D]/18 bg-white px-4 text-xs font-semibold text-[#0B0B0D]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-lg bg-[#0B0B0D] px-5 text-xs font-bold text-white hover:bg-[#27272A]"
              >
                Simpan Panduan
              </button>
            </div>
          </form>
        )}

        {!selectedPositionId ? (
          <div className="py-12 text-center text-sm text-[#4B4B52]">
            Silakan pilih jabatan terlebih dahulu.
          </div>
        ) : guides.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#0B0B0D]/18 bg-[#F6F6F5]/60 py-10 text-center text-sm text-[#4B4B52]">
            Belum ada panduan tambahan untuk jabatan ini.
          </div>
        ) : (
          <div className="space-y-3">
            {guides.map((guide) => (
              <div
                key={guide.id}
                className="rounded-xl border border-[#0B0B0D]/10 bg-[#F6F6F5]/60 p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-[#0B0B0D]">{guide.title}</h3>
                    <span className="mt-0.5 inline-block text-[11px] font-semibold text-[#4B4B52]">
                      Urutan #{guide.order_idx}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(guide.id)}
                    aria-label={`Hapus panduan ${guide.title}`}
                    className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[#0B0B0D]/12 bg-white text-[#4B4B52] hover:border-[#991B1B]/30 hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                  >
                    <Trash size={14} weight="bold" aria-hidden="true" />
                  </button>
                </div>
                <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#27272A]">
                  {guide.content}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
