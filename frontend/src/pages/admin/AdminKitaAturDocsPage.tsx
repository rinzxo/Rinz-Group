import { useState, useEffect } from 'react'
import { getKitaAturDocs, updateKitaAturDocs, type KitaAturDocsPayload } from '../../services/docs'
import { useUI } from '../../context/UIContext'
import { docsData as defaultDocsData } from '../KitaAturDocsPage' // I will need to export docsData

export function AdminKitaAturDocsPage() {
  const { showAlert } = useUI()
  const [data, setData] = useState<KitaAturDocsPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetchDocs()
  }, [])

  const fetchDocs = async () => {
    setLoading(true)
    try {
      const fetched = await getKitaAturDocs()
      if (fetched) {
        setData(fetched)
      } else {
        // Fallback to fetching default docsData if we can export it or just use a generic empty state
        // For simplicity, we just initialize an empty state
        setData({
          title: 'Panduan Penggunaan KitaAtur',
          description: '',
          logo: '',
          videoUrl: '',
          sections: []
        })
      }
    } catch (err: any) {
      showAlert('Gagal mengambil data docs: ' + err.message, 'Error')
    }
    setLoading(false)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!data) return
    setSaving(true)
    try {
      await updateKitaAturDocs(data)
      showAlert('Dokumentasi berhasil disimpan.', 'Sukses')
    } catch (err: any) {
      showAlert('Gagal menyimpan: ' + err.message, 'Error')
    }
    setSaving(false)
  }

  if (loading) return <div className="text-white/60">Loading...</div>
  if (!data) return <div className="text-white/60">Error loading data.</div>

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-(--font-display) text-3xl text-white">Panduan Aplikasi KitaAtur</h1>
        <p className="mt-2 text-sm text-white/60">Kelola konten halaman dokumentasi produk KitaAtur (Teks, Video, Logo).</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6 rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs font-semibold text-white/60 mb-2 uppercase tracking-widest">Judul Halaman</label>
            <input 
              required 
              type="text" 
              value={data.title} 
              onChange={e => setData({...data, title: e.target.value})} 
              className="w-full rounded-xl bg-black/40 border border-white/10 px-4 py-3 text-white outline-none focus:border-emerald-500" 
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-white/60 mb-2 uppercase tracking-widest">Logo URL / Path</label>
            <input 
              type="text" 
              value={data.logo} 
              onChange={e => setData({...data, logo: e.target.value})} 
              className="w-full rounded-xl bg-black/40 border border-white/10 px-4 py-3 text-white outline-none focus:border-emerald-500" 
              placeholder="/assets/logo/RINZ.png"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-white/60 mb-2 uppercase tracking-widest">Deskripsi Singkat</label>
          <textarea 
            required 
            rows={3} 
            value={data.description} 
            onChange={e => setData({...data, description: e.target.value})} 
            className="w-full rounded-xl bg-black/40 border border-white/10 px-4 py-3 text-white outline-none focus:border-emerald-500" 
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-white/60 mb-2 uppercase tracking-widest">Video Embed URL (YouTube)</label>
          <input 
            type="text" 
            value={data.videoUrl} 
            onChange={e => setData({...data, videoUrl: e.target.value})} 
            className="w-full rounded-xl bg-black/40 border border-white/10 px-4 py-3 text-white outline-none focus:border-emerald-500" 
            placeholder="https://www.youtube.com/embed/..."
          />
        </div>

        <div className="pt-6 border-t border-white/10">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold text-white">Bagian Konten (Sections)</h2>
            <button 
              type="button"
              onClick={() => setData({...data, sections: [...data.sections, { id: Date.now().toString(), title: 'Bagian Baru', icon: '📄', content: '' }]})}
              className="text-xs bg-emerald-500/20 text-emerald-400 px-3 py-1.5 rounded-lg hover:bg-emerald-500/30"
            >
              + Tambah Bagian
            </button>
          </div>
          
          <div className="space-y-6">
            {data.sections.map((section, idx) => (
              <div key={idx} className="p-5 rounded-2xl bg-black/20 border border-white/5 space-y-4 relative group">
                <button 
                  type="button" 
                  onClick={() => setData({...data, sections: data.sections.filter((_, i) => i !== idx)})}
                  className="absolute top-4 right-4 text-xs text-red-500/50 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  Hapus
                </button>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="col-span-2">
                    <label className="block text-[10px] text-white/40 mb-1">Judul Bagian</label>
                    <input 
                      type="text" 
                      value={section.title} 
                      onChange={e => {
                        const newSections = [...data.sections]
                        newSections[idx].title = e.target.value
                        setData({...data, sections: newSections})
                      }} 
                      className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-sm text-white outline-none" 
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/40 mb-1">Ikon / Emoji</label>
                    <input 
                      type="text" 
                      value={section.icon} 
                      onChange={e => {
                        const newSections = [...data.sections]
                        newSections[idx].icon = e.target.value
                        setData({...data, sections: newSections})
                      }} 
                      className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-sm text-white outline-none" 
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] text-white/40 mb-1">Konten (Markdown Mendukung *Bold* dan - List)</label>
                  <textarea 
                    rows={4} 
                    value={section.content} 
                    onChange={e => {
                      const newSections = [...data.sections]
                      newSections[idx].content = e.target.value
                      setData({...data, sections: newSections})
                    }} 
                    className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-sm text-white outline-none" 
                  />
                </div>
              </div>
            ))}
            {data.sections.length === 0 && <p className="text-sm text-white/40">Belum ada bagian yang ditambahkan.</p>}
          </div>
        </div>

        <div className="pt-6 border-t border-white/10 flex justify-end">
          <button 
            type="submit" 
            disabled={saving}
            className="rounded-xl bg-white text-black px-8 py-3 text-sm font-bold uppercase tracking-widest hover:bg-white/90 disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>
    </div>
  )
}
