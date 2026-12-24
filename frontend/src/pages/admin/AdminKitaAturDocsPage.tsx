import { useState, useEffect } from 'react'
import { Plus, Trash } from '@phosphor-icons/react'
import { getKitaAturDocs, updateKitaAturDocs, type KitaAturDocsPayload } from '../../services/docs'
import { docsData } from '../KitaAturDocsPage'
import { useUI } from '../../context/UIContext'

export function AdminKitaAturDocsPage() {
  const { showAlert } = useUI()
  const [data, setData] = useState<KitaAturDocsPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void fetchDocs()
  }, [])

  const fetchDocs = async () => {
    setLoading(true)
    try {
      const fetched = await getKitaAturDocs()
      if (fetched) {
        setData(fetched)
      } else {
        setData(docsData)
      }
    } catch (err: any) {
      await showAlert('Gagal mengambil data docs: ' + err.message, 'Error')
    }
    setLoading(false)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!data) return
    setSaving(true)
    try {
      await updateKitaAturDocs(data)
      await showAlert('Dokumentasi berhasil disimpan.', 'Sukses')
    } catch (err: any) {
      await showAlert('Gagal menyimpan: ' + err.message, 'Error')
    }
    setSaving(false)
  }

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center text-sm text-[#4B4B52]">
        Memuat dokumentasi...
      </div>
    )
  }
  if (!data) {
    return <div className="py-12 text-center text-sm text-[#991B1B]">Gagal memuat data dokumentasi.</div>
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <header className="border-b border-[#0B0B0D]/10 pb-6">
        <p className="text-xs font-semibold text-[#4B4B52]">CMS Produk</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
          Panduan Aplikasi KitaAtur
        </h1>
        <p className="mt-1 text-xs text-[#4B4B52]">
          Kelola konten halaman dokumentasi produk KitaAtur (judul, video, logo, dan bagian konten).
        </p>
      </header>

      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-xl border border-[#0B0B0D]/10 bg-white p-6"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="doc-title" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
              Judul Halaman
            </label>
            <input
              id="doc-title"
              required
              type="text"
              value={data.title}
              onChange={(e) => setData({ ...data, title: e.target.value })}
              className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="doc-logo" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
              Logo URL / Path
            </label>
            <input
              id="doc-logo"
              type="text"
              value={data.logo}
              onChange={(e) => setData({ ...data, logo: e.target.value })}
              placeholder="/assets/logo/RINZ.png"
              className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
            />
          </div>
        </div>

        <div>
          <label htmlFor="doc-desc" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
            Deskripsi Singkat
          </label>
          <textarea
            id="doc-desc"
            required
            rows={3}
            value={data.description}
            onChange={(e) => setData({ ...data, description: e.target.value })}
            className="w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] p-3.5 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="doc-video" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
            Video Embed URL (YouTube)
          </label>
          <input
            id="doc-video"
            type="text"
            value={data.videoUrl}
            onChange={(e) => setData({ ...data, videoUrl: e.target.value })}
            placeholder="https://www.youtube.com/embed/..."
            className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
          />
        </div>

        <div className="border-t border-[#0B0B0D]/10 pt-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0B0B0D]">Bagian Konten (Sections)</h2>
            <button
              type="button"
              onClick={() =>
                setData({
                  ...data,
                  sections: [
                    ...data.sections,
                    { id: Date.now().toString(), title: 'Bagian Baru', icon: 'Doc', content: '' },
                  ],
                })
              }
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
            >
              <Plus size={14} weight="bold" aria-hidden="true" />
              Tambah Bagian
            </button>
          </div>

          <div className="space-y-4">
            {data.sections.map((section, idx) => (
              <div
                key={idx}
                className="space-y-3 rounded-xl border border-[#0B0B0D]/10 bg-[#F6F6F5]/60 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold text-[#4B4B52]">
                        Judul Bagian
                      </label>
                      <input
                        type="text"
                        value={section.title}
                        onChange={(e) => {
                          const next = [...data.sections]
                          next[idx].title = e.target.value
                          setData({ ...data, sections: next })
                        }}
                        className="min-h-[38px] w-full rounded-lg border border-[#0B0B0D]/15 bg-white px-3 text-sm text-[#0B0B0D]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#4B4B52]">
                        Label Ikon
                      </label>
                      <input
                        type="text"
                        value={section.icon}
                        onChange={(e) => {
                          const next = [...data.sections]
                          next[idx].icon = e.target.value
                          setData({ ...data, sections: next })
                        }}
                        className="min-h-[38px] w-full rounded-lg border border-[#0B0B0D]/15 bg-white px-3 text-sm text-[#0B0B0D]"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setData({ ...data, sections: data.sections.filter((_, i) => i !== idx) })
                    }
                    aria-label={`Hapus bagian ${section.title}`}
                    className="mt-5 flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#0B0B0D]/12 bg-white text-[#4B4B52] hover:border-[#991B1B]/30 hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                  >
                    <Trash size={14} weight="bold" aria-hidden="true" />
                  </button>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#4B4B52]">
                    Konten (Markdown mendukung *Bold* dan - List)
                  </label>
                  <textarea
                    rows={4}
                    value={section.content}
                    onChange={(e) => {
                      const next = [...data.sections]
                      next[idx].content = e.target.value
                      setData({ ...data, sections: next })
                    }}
                    className="w-full rounded-lg border border-[#0B0B0D]/15 bg-white p-3 text-sm text-[#0B0B0D]"
                  />
                </div>
              </div>
            ))}
            {data.sections.length === 0 && (
              <p className="rounded-lg border border-dashed border-[#0B0B0D]/18 py-8 text-center text-xs text-[#4B4B52]">
                Belum ada bagian yang ditambahkan.
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end border-t border-[#0B0B0D]/10 pt-5">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[42px] rounded-lg bg-[#0B0B0D] px-6 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
          >
            {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>
    </div>
  )
}
