import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useUiText } from '../i18n/useUiText'
import { getKitaAturDocs, type KitaAturDocsPayload } from '../services/docs'

// CMS Structure Simulation
// In the future, this data can be fetched from an API (e.g., Supabase/Firebase)
export const docsData = {
  title: 'Panduan Penggunaan KitaAtur',
  description: 'Selamat datang di KitaAtur, solusi modern untuk mengelola absensi dan keuangan organisasi Anda secara transparan dan efisien. Dokumen ini akan memandu Anda memahami fitur-fitur utama yang ada di dalam aplikasi.',
  logo: '/assets/logo/RINZ.png', // Placeholder for app logo
  videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ', // Placeholder YT Video
  sections: [
    {
      id: 'workspace',
      title: '1. Struktur Ruang Kerja (Workspace)',
      icon: '🏢',
      content: `KitaAtur memisahkan area kerja Anda menjadi dua bagian utama:
- **Personal Space**: Ruang pribadi Anda untuk melihat ringkasan keuangan pribadi, riwayat absensi Anda, dan notifikasi personal.
- **Organization Space**: Ruang kolaborasi tempat Anda mengelola anggota, absensi, dan keuangan suatu organisasi. Anda bisa membuat banyak organisasi atau diundang ke organisasi lain.`
    },
    {
      id: 'roles',
      title: '2. Manajemen Organisasi & Peran',
      icon: '👥',
      content: `Setiap organisasi memiliki struktur peran (role) yang menentukan hak akses anggotanya:
- **Head (Ketua)**: Memiliki akses penuh. Bisa mengubah pengaturan organisasi, menghapus anggota, menarik uang kas, membuka sesi absensi, hingga menerima kolaborasi agenda.
- **Sekretaris**: Fokus pada administrasi. Bisa membuka/menutup sesi absensi, melakukan *Bantu Absen*, dan menyetujui kolaborasi agenda antar-organisasi.
- **Bendahara**: Fokus pada keuangan. Bisa mencatat pemasukan/pengeluaran kas, mengatur Target Tabungan (Goals), dan menagih iuran anggota.
- **Member (Anggota)**: Hanya bisa melihat transparansi keuangan, riwayat absensi pribadi, dan melakukan absensi (Check-in/Check-out) pada sesi yang sedang berjalan.

> **Tip Delegasi Absen:** Jika seorang *Member* diberikan status khusus (Delegasi), ia akan diizinkan untuk membantu melakukan absensi masal (*Bantu Absen*) layaknya Sekretaris.`
    },
    {
      id: 'attendance',
      title: '3. Fitur Absensi & Kehadiran',
      icon: '📍',
      subsections: [
        {
          title: 'A. Sesi Absensi & GPS',
          content: 'Sekretaris atau Ketua dapat membuat **Sesi Absensi** (contoh: Rapat Rutin, Acara Lomba). Anggota yang hadir harus melakukan *Check-in* melalui aplikasinya sendiri. Sistem akan memvalidasi **Koordinat GPS** dan radius jarak untuk memastikan anggota benar-benar berada di lokasi.'
        },
        {
          title: 'B. Bantu Absen (Manual Check-In)',
          content: 'Jika ada anggota yang HP-nya bermasalah, panitia (Ketua/Sekretaris/Delegasi) bisa menggunakan fitur **Bantu Absen**. Panitia tinggal memilih nama anggota yang hadir, memasukkan **PIN Sesi** untuk otorisasi, dan kehadiran akan langsung tercatat tanpa validasi GPS.'
        },
        {
          title: 'C. Kolaborasi Agenda Antar-Organisasi',
          content: `Punya acara gabungan dengan organisasi lain? 
1. Organisasi Pembuat membuat sesi absensi dan membagikan undangan kolaborasi.
2. Organisasi Penerima (Ketua/Sekretaris) menerima undangan tersebut di tab *Agenda*.
3. Setelah disetujui, anggota dari kedua organisasi dapat melakukan absensi pada sesi yang sama! Di halaman *Bantu Absen*, panitia juga akan melihat daftar anggota gabungan dari kedua organisasi tersebut.`
        }
      ]
    },
    {
      id: 'finance',
      title: '4. Fitur Keuangan Transparan',
      icon: '💰',
      subsections: [
        {
          title: 'A. Uang Kas & Transaksi',
          content: 'Setiap pemasukan (seperti uang kas rutin bulanan) dan pengeluaran organisasi dicatat secara *real-time*. Seluruh anggota bisa melihat sisa saldo dan ke mana saja uang tersebut mengalir, menjamin 100% transparansi!'
        },
        {
          title: 'B. Tujuan Keuangan (Goals)',
          content: `Bendahara dapat membuat 2 jenis tujuan keuangan:
- **Target Tabungan**: Mengumpulkan dana untuk tujuan tertentu (misal: "Dana Baju PDH Rp5.000.000").
- **Batas Anggaran (Budget)**: Membatasi pengeluaran untuk suatu divisi (misal: "Batas Konsumsi Rp500.000").

Setiap kali transaksi baru dicatat, bendahara bisa mengalokasikannya ke *Goal* tertentu sehingga progres (grafik persentase) akan terisi secara otomatis.`
        }
      ]
    },
    {
      id: 'settings',
      title: '5. Pengaturan & Notifikasi',
      icon: '⚙️',
      content: `- **Notifikasi Real-Time**: Aplikasi KitaAtur mendukung PWA (Progressive Web App). Jika Anda menginstalnya ke layar utama HP, Anda dapat menerima notifikasi *push* (seperti pengingat absen atau tagihan uang kas) secara instan.
- **Profil & Avatar**: Jangan lupa lengkapi nama dan foto profil Anda di menu **Pengaturan**, agar panitia mudah mengenali Anda di daftar absensi.

> **Penting - Izin GPS (PWA):** Jika Anda menggunakan aplikasi KitaAtur versi instalasi PWA di Android/iOS dan mengalami gagal deteksi lokasi, pastikan Anda telah memberikan **Izin Lokasi (Allow Location)** melalui setelan situs (*Site Settings*) di browser Chrome/Safari Anda.`
    }
  ]
}

const renderMarkdownText = (text: string) => {
  // Simple markdown renderer for bold, lists, and blockquotes
  let html = text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/\n> (.*?)(?=\n|$)/g, '<blockquote className="border-l-4 border-emerald-500/50 bg-emerald-500/10 p-4 my-4 rounded-r-lg text-emerald-100/90 text-sm">$1</blockquote>')
    .replace(/\n- (.*?)(?=\n|$)/g, '<li className="ml-4 list-disc text-white/80">$1</li>')
    .replace(/\n(\d+)\. (.*?)(?=\n|$)/g, '<li className="ml-4 list-decimal text-white/80">$2</li>')
    .replace(/\n/g, '<br />')
  
  return <div dangerouslySetInnerHTML={{ __html: html }} className="text-white/80 leading-relaxed text-sm sm:text-base space-y-4" />
}

export function KitaAturDocsPage() {
  const { strings } = useUiText()
  const [data, setData] = useState<KitaAturDocsPayload>(docsData)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    window.scrollTo(0, 0)
    
    getKitaAturDocs().then(fetched => {
      if (fetched) {
        setData(fetched)
        document.title = `${fetched.title} | Rinz Group`
      } else {
        document.title = `${docsData.title} | Rinz Group`
      }
      setLoading(false)
    }).catch(err => {
      console.error(err)
      document.title = `${docsData.title} | Rinz Group`
      setLoading(false)
    })
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#050607]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-emerald-500" />
      </div>
    )
  }

  return (
    <div className="relative min-h-screen pt-[calc(5rem+var(--safe-area-top))] pb-20 bg-[#050607]">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-emerald-500/10 blur-[120px] rounded-full translate-x-1/3 -translate-y-1/3" />
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-blue-500/10 blur-[100px] rounded-full -translate-x-1/3 translate-y-1/3" />
      </div>

      <div className="relative mx-auto max-w-5xl px-6 sm:px-10 lg:px-12 flex flex-col md:flex-row gap-12">
        {/* Sidebar Navigation */}
        <div className="hidden md:block w-64 shrink-0">
          <div className="sticky top-[calc(6rem+var(--safe-area-top))] glass-panel rounded-2xl border-white/10 p-6 bg-white/5">
            <h3 className="text-xs font-bold tracking-[0.2em] uppercase text-white/50 mb-6">Daftar Isi</h3>
            <nav className="space-y-3">
              {data.sections.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="block text-sm text-white/70 hover:text-white transition-colors"
                >
                  <span className="mr-2">{section.icon}</span>
                  {section.title.split('. ')[1] || section.title}
                </a>
              ))}
            </nav>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 max-w-3xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-12 text-center md:text-left"
          >
            <div className="inline-flex items-center justify-center p-3 glass-panel rounded-2xl border-white/10 bg-white/5 mb-6">
              <img src={data.logo} alt="Logo" className="h-12 w-auto object-contain drop-shadow-lg" />
            </div>
            <h1 className="font-(--font-display) text-4xl sm:text-5xl lg:text-6xl text-white tracking-[-0.04em] mb-6">
              {data.title}
            </h1>
            <p className="text-white/70 text-lg leading-relaxed max-w-2xl">
              {data.description}
            </p>
          </motion.div>

          {/* YT Video Embed */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="mb-16 aspect-video w-full rounded-3xl overflow-hidden border border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.3)] bg-black"
          >
            <iframe
              width="100%"
              height="100%"
              src={data.videoUrl}
              title="YouTube video player"
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            ></iframe>
          </motion.div>

          <div className="space-y-16">
            {data.sections.map((section, idx) => (
              <motion.section
                key={section.id}
                id={section.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-100px' }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                className="scroll-mt-32"
              >
                <div className="flex items-center gap-4 mb-6 pb-4 border-b border-white/10">
                  <span className="flex items-center justify-center w-12 h-12 rounded-xl bg-white/10 border border-white/10 text-2xl">
                    {section.icon}
                  </span>
                  <h2 className="font-(--font-display) text-2xl sm:text-3xl text-white tracking-[-0.02em]">
                    {section.title}
                  </h2>
                </div>

                {section.content && (
                  <div className="glass-panel p-6 sm:p-8 rounded-3xl border-white/10 bg-white/5">
                    {renderMarkdownText(section.content)}
                  </div>
                )}

                {section.subsections && (
                  <div className="space-y-6 mt-6">
                    {section.subsections.map((sub, sidx) => (
                      <div key={sidx} className="glass-panel p-6 rounded-2xl border-white/10 bg-white/[0.03]">
                        <h3 className="text-xl font-semibold text-white mb-3">{sub.title}</h3>
                        {renderMarkdownText(sub.content)}
                      </div>
                    ))}
                  </div>
                )}
              </motion.section>
            ))}
          </div>
          
          {/* Footer of Docs */}
          <div className="mt-20 pt-8 border-t border-white/10 text-center">
            <p className="text-sm text-white/40">
              © {new Date().getFullYear()} Rinz Group. Dokumen ini dikelola melalui CMS Rinz Group.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
