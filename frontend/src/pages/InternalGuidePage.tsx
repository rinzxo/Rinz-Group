import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import {
  MASTER_GUIDE,
  ROLE_GUIDES,
  type CoordinationItem,
  type RoleGuide,
} from '../data/internalGuides'

const DIVISIONS = ['Semua', 'Holding', 'Marketing', 'KitaAtur', 'KitaKupas', 'DesainKita'] as const

const shortText = (text: string, maxLen: number) =>
  text.length <= maxLen ? text : `${text.slice(0, maxLen - 1).trimEnd()}…`

function RoleCoordinationSvg({ role }: { role: RoleGuide }) {
  const partners = role.koordinasi
  const n = partners.length
  const rowH = 52
  const repBoxY = 16
  const svgH = Math.max(210, 74 + n * rowH)
  const meBoxY = Math.max(repBoxY + 72, Math.floor((svgH - 42 - 60) / 2))
  const finalH = Math.max(svgH, meBoxY + 104)
  const legendY = finalH - 22

  return (
    <>
      {/* Mobile-friendly vertical coordination diagram */}
      <div className="sm:hidden glass-panel rounded-2xl p-4 space-y-3">
        <div className="rounded-xl border border-white/20 bg-white/[0.05] px-3 py-2.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/55">
            Atasan / Lapor Utama
          </div>
          <div className="text-xs font-semibold text-white mt-0.5">{role.reportsTo}</div>
        </div>

        <div className="flex justify-center text-white/70 text-xs font-semibold">↑ Lapor Utama</div>

        <div className="rounded-xl border border-white/40 bg-white/[0.12] px-3.5 py-3 text-center">
          <div className="text-sm font-bold text-white">{role.name}</div>
          <div className="text-xs text-white/75 mt-0.5">{role.title}</div>
        </div>

        <div className="space-y-2 pt-1">
          {partners.map((item: CoordinationItem, idx: number) => {
            const style =
              item.direction === 'out'
                ? 'border-sky-400/30 bg-sky-500/[0.08] text-sky-300'
                : item.direction === 'in'
                  ? 'border-emerald-400/30 bg-emerald-500/[0.08] text-emerald-300'
                  : 'border-violet-400/30 bg-violet-500/[0.08] text-violet-300'
            const label =
              item.direction === 'out'
                ? 'KIRIM / AJUKAN →'
                : item.direction === 'in'
                  ? '← TERIMA DARI'
                  : '↔ 2 ARAH'
            return (
              <div key={item.who + idx} className={`rounded-xl border px-3 py-2.5 ${style}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">{item.who}</span>
                  <span className="text-[10px] font-bold shrink-0">{label}</span>
                </div>
                <p className="text-xs text-white/75 mt-1">{item.what}</p>
              </div>
            )
          })}
        </div>
      </div>

      {/* Desktop / Tablet SVG graph */}
      <div className="hidden sm:block glass-panel rounded-2xl p-4 sm:p-5 overflow-x-auto">
        <svg
          viewBox={`0 0 760 ${finalH}`}
          className="w-full h-auto"
          xmlns="http://www.w3.org/2000/svg"
        >
        <defs>
          <marker id="g-arr-up" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#e2e8f0" />
          </marker>
          <marker id="g-arr-out" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
          </marker>
          <marker id="g-arr-in" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#34d399" />
          </marker>
          <marker id="g-arr-both" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#a78bfa" />
          </marker>
        </defs>

        {/* Atasan / Lapor Utama */}
        <rect x="16" y={repBoxY} width="260" height="46" rx="10" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.22)" />
        <text x="146" y={repBoxY + 17} textAnchor="middle" fill="rgba(255,255,255,0.55)" fontSize="8.5" fontWeight="700" letterSpacing="0.8">
          ATASAN / LAPOR UTAMA
        </text>
        <text x="146" y={repBoxY + 34} textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="600">
          {shortText(role.reportsTo, 38)}
        </text>

        {/* Upward arrow ME -> Atasan */}
        <line
          x1="146"
          y1={meBoxY}
          x2="146"
          y2={repBoxY + 46}
          stroke="#e2e8f0"
          strokeWidth="1.8"
          markerEnd="url(#g-arr-up)"
        />

        {/* Current Role Card */}
        <rect x="16" y={meBoxY} width="356" height="60" rx="12" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.42)" strokeWidth="1.4" />
        <text x="194" y={meBoxY + 25} textAnchor="middle" fill="#ffffff" fontSize="11.5" fontWeight="700">
          {shortText(role.name, 40)}
        </text>
        <text x="194" y={meBoxY + 43} textAnchor="middle" fill="rgba(255,255,255,0.72)" fontSize="9.2">
          {shortText(role.title, 48)}
        </text>

        {/* Partner Nodes */}
        {partners.map((item: CoordinationItem, idx: number) => {
          const py = 16 + idx * rowH
          const cy = py + 21
          const startY = meBoxY + 30

          let stroke = '#a78bfa'
          let badge = '↔ 2 ARAH'
          let boxFill = 'rgba(167,139,250,0.08)'
          let boxStroke = 'rgba(167,139,250,0.32)'
          let badgeColor = '#c4b5fd'

          if (item.direction === 'out') {
            stroke = '#38bdf8'
            badge = 'KIRIM / AJUKAN →'
            boxFill = 'rgba(56,189,248,0.08)'
            boxStroke = 'rgba(56,189,248,0.32)'
            badgeColor = '#7dd3fc'
          } else if (item.direction === 'in') {
            stroke = '#34d399'
            badge = '← TERIMA DARI'
            boxFill = 'rgba(52,211,153,0.08)'
            boxStroke = 'rgba(52,211,153,0.32)'
            badgeColor = '#6ee7b7'
          }

          return (
            <g key={item.who + idx}>
              {item.direction === 'out' && (
                <path
                  d={`M 372 ${startY} C 422 ${startY}, 422 ${cy}, 466 ${cy}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth="1.8"
                  strokeDasharray="5 3"
                  markerEnd="url(#g-arr-out)"
                />
              )}
              {item.direction === 'in' && (
                <path
                  d={`M 466 ${cy} C 422 ${cy}, 422 ${startY}, 372 ${startY}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth="1.8"
                  strokeDasharray="5 3"
                  markerEnd="url(#g-arr-in)"
                />
              )}
              {item.direction === 'both' && (
                <path
                  d={`M 372 ${startY} C 422 ${startY}, 422 ${cy}, 466 ${cy}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth="1.8"
                  markerStart="url(#g-arr-both)"
                  markerEnd="url(#g-arr-both)"
                />
              )}

              <rect x="466" y={py} width="278" height="42" rx="8" fill={boxFill} stroke={boxStroke} />
              <text x="477" y={py + 16} fill="#ffffff" fontSize="9.2" fontWeight="700">
                {shortText(item.who, 33)}
              </text>
              <text x="735" y={py + 15} textAnchor="end" fill={badgeColor} fontSize="7.4" fontWeight="700">
                {badge}
              </text>
              <text x="477" y={py + 32} fill="rgba(255,255,255,0.72)" fontSize="8.1">
                {shortText(item.what, 48)}
              </text>
            </g>
          )
        })}

        {/* Legend */}
        <line x1="16" y1={legendY - 10} x2="744" y2={legendY - 10} stroke="rgba(255,255,255,0.12)" />
        <text x="16" y={legendY + 5} fill="rgba(255,255,255,0.55)" fontSize="8" fontWeight="700">
          ARAH PANAH:
        </text>
        <text x="92" y={legendY + 5} fill="#e2e8f0" fontSize="8">
          ↑ Lapor ke Atasan
        </text>
        <text x="208" y={legendY + 5} fill="#7dd3fc" fontSize="8" fontWeight="600">
          → Kirim / Ajukan ke Dia
        </text>
        <text x="364" y={legendY + 5} fill="#6ee7b7" fontSize="8" fontWeight="600">
          ← Terima Info / Laporan dari Dia
        </text>
        <text x="564" y={legendY + 5} fill="#c4b5fd" fontSize="8" fontWeight="600">
          ↔ Diskusi 2 Arah
        </text>
      </svg>
      </div>
    </>
  )
}

function MasterOverviewView() {
  const divisions = [
    {
      name: '1. Divisi Holding & Pimpinan Inti',
      accent: 'border-white/20',
      items: [
        { role: 'CEO / Direktur Umum', person: 'Laksmana Ibrahim Rino', status: 'filled' },
        { role: 'Chief of Staff', person: 'Alif Kay Anson', status: 'filled' },
        { role: 'COO & Lead RG3C', person: 'Iqbal Khoirul Huda', status: 'filled' },
        { role: 'CFO (Keuangan & Kas)', person: 'Valen Lintang W.', status: 'filled' },
        { role: 'CMO (Marketing & Brand)', person: 'Ahmad Sulthan Fariz', status: 'filled' },
        { role: 'CSO', person: 'Rafael Baron (Evaluasi / Beku 2 bln)', status: 'warn' },
      ],
    },
    {
      name: '2. Divisi Teknologi / Dev (Shared)',
      accent: 'border-cyan-400/30',
      items: [
        { role: 'Lead Developer', person: 'Masih dirangkap CEO', status: 'warn' },
        { role: '[KOSONG — PRIORITAS 1]', person: 'Fullstack / Web Developer (lepas coding CEO)', status: 'empty' },
        { role: '[KOSONG]', person: 'QA Tester / Tech Support', status: 'empty' },
      ],
    },
    {
      name: '3. Divisi Marketing & Sosmed',
      accent: 'border-amber-400/30',
      items: [
        { role: 'Lead Marketing', person: 'CMO (Ahmad Sulthan Fariz)', status: 'filled' },
        { role: 'Head Of Social Media', person: 'Agil Daffa Aryasatya', status: 'filled' },
        { role: 'Marketing Staff', person: 'M. Dafa Ali & Fabian Indra Mahreza', status: 'filled' },
        { role: '[KOSONG — Opsional]', person: 'Video Creator / Ads Specialist', status: 'empty' },
      ],
    },
    {
      name: '4. Unit KitaAtur (Aplikasi / SaaS)',
      accent: 'border-emerald-400/30',
      items: [
        { role: 'Head of KitaAtur', person: 'Dirgarin Nael', status: 'filled' },
        { role: 'CS & Pandu User (Shared)', person: 'Fabian Indra Mahreza', status: 'filled' },
        { role: 'Developer Aplikasi', person: 'Pakai Divisi Tech (Shared)', status: 'filled' },
      ],
    },
    {
      name: '5. Unit KitaKupas (Media / Blog UMKM)',
      accent: 'border-emerald-400/30',
      items: [
        { role: 'Head of KitaKupas', person: 'M. Nazriel', status: 'filled' },
        { role: '[KOSONG — PRIORITAS 2]', person: 'Penulis / Kontributor UMKM', status: 'empty' },
        { role: '[KOSONG]', person: 'Editor / SEO Konten', status: 'empty' },
      ],
    },
    {
      name: '6. Unit DesainKita Studio (Tim Lengkap)',
      accent: 'border-emerald-400/30',
      items: [
        { role: 'Head & Graphic Designer', person: 'Kirani', status: 'filled' },
        { role: 'Secretary & Client Admin', person: 'Keinara', status: 'filled' },
        { role: 'Produksi Studio (5 Org)', person: 'Iqbal, Adnan, M. Daffa, Devano, Aqil', status: 'filled' },
        { role: 'Sosmed & Web', person: 'Agil (Shared) & Divisi Tech (Shared)', status: 'filled' },
      ],
    },
    {
      name: '7. Komunitas RG3C & Unit GameKita',
      accent: 'border-white/15',
      items: [
        { role: 'Lead RG3C', person: 'COO (Iqbal Khoirul Huda)', status: 'filled' },
        { role: '[KOSONG — Prioritas 3]', person: 'Community Coordinator RG3C', status: 'empty' },
        { role: '[KOSONG TOTAL — Tunda]', person: 'Head & Tim GameKita (Bekukan dulu)', status: 'empty' },
      ],
    },
  ]

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        {divisions.map((div) => (
          <div key={div.name} className={`glass-panel rounded-2xl p-4 sm:p-5 border ${div.accent}`}>
            <h3 className="font-display text-sm font-bold tracking-wide text-white mb-3 pb-2 border-b border-white/10">
              {div.name}
            </h3>
            <div className="space-y-2">
              {div.items.map((item, idx) => {
                const badgeClass =
                  item.status === 'empty'
                    ? 'bg-rose-500/10 border-rose-400/40 border-dashed text-rose-200'
                    : item.status === 'warn'
                      ? 'bg-amber-500/10 border-amber-400/30 text-amber-200'
                      : 'bg-white/[0.04] border-white/10 text-white/90'
                return (
                  <div key={idx} className={`rounded-lg border px-3 py-2 text-xs sm:text-sm ${badgeClass}`}>
                    <span className="font-semibold block">{item.role}</span>
                    <span className="text-white/70 text-xs">{item.person}</span>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="glass-panel rounded-2xl p-5 space-y-3">
        <h3 className="font-display text-base font-bold text-white">3 Aturan Main Desentralisasi</h3>
        <ol className="list-decimal pl-5 space-y-2 text-sm text-white/80 leading-relaxed">
          <li>
            <strong className="text-white">Kalau CEO Punya Ide Dadakan:</strong> Taruh di <em>Bank Ide</em> atau kirim sebagai usulan, bukan perintah mendadak hari itu juga. Pemilik jabatan yang berhak pilih, tunda, atau tolak.
          </li>
          <li>
            <strong className="text-white">Kalau Ada Kerja Sama Besar (Level Holding):</strong> CEO negosiasi di depan, cek cepat ke <strong>CFO</strong> (aman kas?) dan <strong>COO</strong> (tim sanggup?), baru deal. Eksekusi harian diserahkan ke COO / Head of Unit.
          </li>
          <li>
            <strong className="text-white">Laporan Mingguan 30 Menit (4 Angka):</strong> <strong>CFO</strong> (kas) · <strong>CMO</strong> (leads/user baru) · <strong>COO</strong> (proyek selesai vs macet) · <strong>Head of Unit</strong> (fitur/artikel/proyek selesai).
          </li>
        </ol>
      </div>
    </div>
  )
}

export function InternalGuidePage() {
  const { slug } = useParams<{ slug?: string }>()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [division, setDivision] = useState<string>('Semua')
  const [viewMode, setViewMode] = useState<'visual' | 'markdown'>('visual')
  const [copied, setCopied] = useState(false)

  const activeSlug = slug || MASTER_GUIDE.slug
  const activeRole = useMemo(
    () => ROLE_GUIDES.find((r) => r.slug === activeSlug) ?? null,
    [activeSlug],
  )
  const isMaster = !activeRole

  const filteredRoles = useMemo(() => {
    const q = search.trim().toLowerCase()
    return ROLE_GUIDES.filter((r) => {
      const matchDiv = division === 'Semua' || r.division === division
      const matchQ =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.unit.toLowerCase().includes(q)
      return matchDiv && matchQ
    })
  }, [search, division])

  const currentPdfUrl = activeRole ? activeRole.pdfUrl : MASTER_GUIDE.pdfUrl
  const currentMarkdown = activeRole ? activeRole.markdown : MASTER_GUIDE.markdown

  const handleSelect = (targetSlug: string) => {
    setCopied(false)
    navigate(targetSlug === MASTER_GUIDE.slug ? '/guide' : `/guide/${targetSlug}`)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleCopyMd = async () => {
    await navigator.clipboard.writeText(currentMarkdown)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#050505] text-white grid-glow">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        {/* Top Bar */}
        <header className="glass-panel rounded-2xl px-5 py-4 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/50">
              Rinz Group · Internal Handbook
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white mt-0.5">
              Panduan Jabatan &amp; Peta Koordinasi
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-white/15 bg-white/[0.04] p-1 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('visual')}
                className={`px-3 py-1.5 rounded-full font-medium transition ${
                  viewMode === 'visual' ? 'bg-white text-black' : 'text-white/70 hover:text-white'
                }`}
              >
                Panduan &amp; Grafik
              </button>
              <button
                type="button"
                onClick={() => setViewMode('markdown')}
                className={`px-3 py-1.5 rounded-full font-medium transition ${
                  viewMode === 'markdown' ? 'bg-white text-black' : 'text-white/70 hover:text-white'
                }`}
              >
                Markdown (.md)
              </button>
            </div>

            <a
              href={currentPdfUrl}
              download
              className="inline-flex items-center gap-2 rounded-full bg-white text-black px-4 py-2 text-xs font-bold hover:bg-white/90 transition"
            >
              <span>Download PDF</span>
            </a>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-[310px_minmax(0,1fr)] gap-6 items-start">
          {/* Sidebar */}
          <aside className="glass-panel rounded-2xl p-4 min-w-0 lg:sticky lg:top-6 space-y-4">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau jabatan..."
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-white/40"
            />

            <div className="flex flex-wrap gap-1.5">
              {DIVISIONS.map((div) => (
                <button
                  key={div}
                  type="button"
                  onClick={() => setDivision(div)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                    division === div
                      ? 'bg-white text-black border-white'
                      : 'bg-white/[0.03] text-white/70 border-white/12 hover:border-white/30'
                  }`}
                >
                  {div}
                </button>
              ))}
            </div>

            <div className="space-y-1.5 max-h-64 lg:max-h-[60vh] overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => handleSelect(MASTER_GUIDE.slug)}
                className={`w-full text-left rounded-xl px-3 py-2.5 border transition ${
                  isMaster
                    ? 'bg-white text-black border-white'
                    : 'bg-white/[0.04] text-white border-white/12 hover:bg-white/[0.08]'
                }`}
              >
                <div className="text-[10px] font-bold uppercase tracking-wider opacity-70">Dokumen Induk</div>
                <div className="text-xs font-bold mt-0.5">Peta Divisi &amp; Posisi Kosong</div>
              </button>

              {filteredRoles.map((r) => {
                const selected = activeRole?.slug === r.slug
                return (
                  <button
                    key={r.slug}
                    type="button"
                    onClick={() => handleSelect(r.slug)}
                    className={`w-full text-left rounded-xl px-3 py-2.5 border transition ${
                      selected
                        ? 'bg-white text-black border-white'
                        : 'bg-white/[0.02] text-white border-white/10 hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className={`text-[11px] font-semibold ${selected ? 'text-black/70' : 'text-white/55'}`}>
                      {r.name}
                    </div>
                    <div className="text-xs font-bold leading-snug mt-0.5">{r.title}</div>
                  </button>
                )
              })}

              {filteredRoles.length === 0 && (
                <p className="text-xs text-white/45 py-4 text-center">Tidak ada jabatan yang cocok.</p>
              )}
            </div>
          </aside>

          {/* Main Content */}
          <main className="min-w-0 space-y-6">
            {/* Title Banner */}
            <section className="glass-panel rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-0.5 text-[11px] font-semibold text-white/80">
                  {activeRole ? activeRole.unit : 'Holding & Semua Unit'}
                </span>
                {activeRole && (
                  <span className="rounded-full border border-white/12 bg-white/[0.03] px-3 py-0.5 text-[11px] text-white/60">
                    Lapor Utama: {activeRole.reportsTo}
                  </span>
                )}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                {activeRole ? activeRole.title : MASTER_GUIDE.title}
              </h2>
              <p className="text-sm sm:text-base text-white/75 mt-2 leading-relaxed">
                {activeRole ? (
                  <>
                    <strong className="text-white">Pemegang Jabatan:</strong> {activeRole.name} — {activeRole.tujuan}
                  </>
                ) : (
                  MASTER_GUIDE.subtitle
                )}
              </p>
            </section>

            {viewMode === 'markdown' ? (
              <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/55">
                    Format Markdown (.md)
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyMd}
                    className="rounded-full border border-white/20 bg-white/[0.06] px-3.5 py-1 text-xs font-semibold text-white hover:bg-white/15 transition"
                  >
                    {copied ? 'Tersalin!' : 'Salin Markdown'}
                  </button>
                </div>
                <article className="prose prose-invert prose-sm sm:prose-base max-w-none prose-headings:font-display prose-pre:bg-black/60 prose-pre:border prose-pre:border-white/15">
                  <ReactMarkdown
                    components={{
                      pre({ node, children, ...props }) {
                        const firstChild = node?.children?.[0] as
                          | { properties?: { className?: string[] } }
                          | undefined
                        if (
                          firstChild?.properties?.className?.some((c) =>
                            c.includes('language-mermaid'),
                          )
                        ) {
                          return <>{children}</>
                        }
                        return <pre {...props}>{children}</pre>
                      },
                      code({ className, children, ...props }) {
                        if (className?.includes('language-mermaid')) {
                          return activeRole ? (
                            <div className="not-prose my-4">
                              <RoleCoordinationSvg role={activeRole} />
                            </div>
                          ) : (
                            <div className="not-prose my-4">
                              <MasterOverviewView />
                            </div>
                          )
                        }
                        return (
                          <code className={className} {...props}>
                            {children}
                          </code>
                        )
                      },
                    }}
                  >
                    {currentMarkdown}
                  </ReactMarkdown>
                </article>
              </section>
            ) : isMaster ? (
              <MasterOverviewView />
            ) : (
              activeRole && (
                <>
                  {/* Tugas Utama */}
                  <section className="glass-panel rounded-2xl p-5 sm:p-6">
                    <h3 className="font-display text-base font-bold text-white mb-3">
                      Tugas &amp; Tanggung Jawab Utama
                    </h3>
                    <ul className="space-y-2 text-sm text-white/80 list-disc pl-5 leading-relaxed">
                      {activeRole.tugasHarian.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </section>

                  {/* Otonom vs Batas */}
                  <div className="grid md:grid-cols-2 gap-4">
                    <section className="glass-panel rounded-2xl p-5 border border-emerald-400/25 bg-emerald-500/[0.04]">
                      <h3 className="font-display text-base font-bold text-emerald-300 mb-3">
                        Boleh Putuskan Sendiri (Otonom)
                      </h3>
                      <ul className="space-y-2 text-sm text-white/85 list-disc pl-5 leading-relaxed">
                        {activeRole.otonom.map((o, i) => (
                          <li key={i}>{o}</li>
                        ))}
                      </ul>
                    </section>

                    <section className="glass-panel rounded-2xl p-5 border border-rose-400/25 bg-rose-500/[0.04]">
                      <h3 className="font-display text-base font-bold text-rose-300 mb-3">
                        Harus Tanya / Izin Dulu
                      </h3>
                      <ul className="space-y-2 text-sm text-white/85 list-disc pl-5 leading-relaxed">
                        {activeRole.batas.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    </section>
                  </div>

                  {/* Diagram Koordinasi */}
                  <section className="space-y-3">
                    <h3 className="font-display text-base font-bold text-white px-1">
                      Peta &amp; Grafik Koordinasi
                    </h3>
                    <RoleCoordinationSvg role={activeRole} />
                    <div className="glass-panel rounded-2xl overflow-hidden">
                      <table className="w-full text-left text-sm">
                        <tbody className="divide-y divide-white/10">
                          {activeRole.koordinasi.map((k, idx) => (
                            <tr key={idx} className="hover:bg-white/[0.03]">
                              <td className="px-4 py-3 font-semibold text-white w-2/5 align-top">
                                {k.who}
                              </td>
                              <td className="px-4 py-3 text-white/75 align-top">{k.what}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* KPI */}
                  <section className="glass-panel rounded-2xl p-5 border border-sky-400/25 bg-sky-500/[0.04]">
                    <h3 className="font-display text-base font-bold text-sky-300 mb-3">
                      Ukuran Keberhasilan (Target / KPI)
                    </h3>
                    <ul className="space-y-2 text-sm text-white/85 list-disc pl-5 leading-relaxed">
                      {activeRole.kpi.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </section>
                </>
              )
            )}
          </main>
        </div>
      </div>
    </div>
  )
}
