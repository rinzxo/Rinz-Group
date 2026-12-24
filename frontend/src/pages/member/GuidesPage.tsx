import { useMemo, useState } from 'react'
import { useMember } from '../../context/MemberContext'
import { MASTER_GUIDE, ROLE_GUIDES } from '../../data/internalGuides'

const DIVISIONS = ['Semua', 'Holding', 'Marketing', 'KitaAtur', 'KitaKupas', 'DesainKita'] as const

export function GuidesPage() {
  const { guides, profile } = useMember()
  const [tab, setTab] = useState<'handbook' | 'sop'>('handbook')
  const [division, setDivision] = useState<string>('Semua')
  const [search, setSearch] = useState('')

  const filteredHandbook = useMemo(() => {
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
  }, [division, search])

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <header className="flex flex-col gap-5 border-b border-[#0B0B0D]/12 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0B0B0D]">Panduan Jabatan</h1>
          <p className="mt-1.5 text-sm text-[#4B4B52]">
            {profile?.appRole === 'holding_admin' ||
            profile?.appRole === 'unit_lead' ||
            profile?.position?.category === 'C-Suite'
              ? 'Akses seluruh handbook, arah koordinasi, PDF resmi, dan SOP divisi Rinz Group.'
              : profile?.position
                ? `Panduan kerja, arah komunikasi, dan PDF resmi untuk jabatan ${profile.position.title}.`
                : 'Akses handbook jabatan dan arah koordinasi resmi Rinz Group.'}
          </p>
        </div>

        <div role="tablist" aria-label="Tipe panduan" className="inline-flex rounded-lg border border-[#0B0B0D]/15 bg-white p-1">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'handbook'}
            onClick={() => setTab('handbook')}
            className={`min-h-[38px] rounded-md px-3.5 text-xs font-semibold transition-colors ${
              tab === 'handbook'
                ? 'bg-[#0B0B0D] text-white'
                : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
            }`}
          >
            Handbook &amp; PDF ({ROLE_GUIDES.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'sop'}
            onClick={() => setTab('sop')}
            className={`min-h-[38px] rounded-md px-3.5 text-xs font-semibold transition-colors ${
              tab === 'sop'
                ? 'bg-[#0B0B0D] text-white'
                : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
            }`}
          >
            SOP Jabatan ({guides.length})
          </button>
        </div>
      </header>

      {tab === 'handbook' ? (
        <div className="space-y-6">
          {/* Master Handbook Focal Band */}
          <section className="on-dark flex flex-col justify-between gap-5 rounded-xl bg-[#0B0B0D] p-6 text-white sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-white/70">
                Dokumen Induk
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight">{MASTER_GUIDE.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-white/80">{MASTER_GUIDE.subtitle}</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <a
                href={MASTER_GUIDE.pdfUrl}
                download
                className="inline-flex min-h-[42px] items-center rounded-lg bg-white px-4 text-xs font-bold text-[#0B0B0D] transition-colors hover:bg-[#ECECEA]"
              >
                Unduh PDF Induk
              </a>
              <a
                href="/guide"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[42px] items-center rounded-lg border border-white/30 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/10"
              >
                Buka Grafik Peta
              </a>
            </div>
          </section>

          {/* Search & Division Filter */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter divisi">
              {DIVISIONS.map((div) => (
                <button
                  key={div}
                  type="button"
                  aria-pressed={division === div}
                  onClick={() => setDivision(div)}
                  className={`min-h-[38px] rounded-md px-3 text-xs font-semibold transition-colors ${
                    division === div
                      ? 'bg-[#1E40AF] text-white'
                      : 'border border-[#0B0B0D]/15 bg-white text-[#27272A] hover:border-[#0B0B0D]/40'
                  }`}
                >
                  {div}
                </button>
              ))}
            </div>
            <div>
              <label htmlFor="guide-search" className="sr-only">
                Cari nama atau jabatan
              </label>
              <input
                id="guide-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau jabatan..."
                className="min-h-[40px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3.5 text-xs text-[#0B0B0D] placeholder:text-[#4B4B52] focus:border-[#1E40AF] sm:w-64"
              />
            </div>
          </div>

          {/* Directory Grid */}
          {filteredHandbook.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#0B0B0D]/20 bg-white p-12 text-center text-sm text-[#4B4B52]">
              Tidak ada handbook yang cocok dengan pencarian.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredHandbook.map((role) => (
                <article
                  key={role.slug}
                  className="flex flex-col justify-between rounded-xl border border-[#0B0B0D]/12 bg-white p-5 transition-colors hover:border-[#0B0B0D]/35"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded bg-[#F6F6F5] px-2 py-0.5 text-[11px] font-bold text-[#0B0B0D]">
                        {role.division}
                      </span>
                      <span className="text-[11px] font-medium text-[#4B4B52]">
                        Lapor: {role.reportsTo}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-bold leading-snug text-[#0B0B0D]">
                      {role.title}
                    </h3>
                    <p className="mt-0.5 text-xs font-semibold text-[#4B4B52]">{role.name}</p>
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#27272A]">
                      {role.tujuan}
                    </p>

                    <div className="mt-4 space-y-1.5 border-t border-[#0B0B0D]/10 pt-3">
                      <p className="text-[11px] font-semibold text-[#4B4B52]">
                        Arah Komunikasi Utama
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {role.koordinasi.slice(0, 3).map((k, idx) => (
                          <span
                            key={idx}
                            className="rounded border border-[#0B0B0D]/10 bg-[#F6F6F5] px-2 py-0.5 text-[11px] font-medium text-[#0B0B0D]"
                          >
                            {k.direction === 'out' ? '→ ' : k.direction === 'in' ? '← ' : '↔ '}
                            {k.who.split('(')[0].trim()}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex gap-2">
                    <a
                      href={role.pdfUrl}
                      download
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg bg-[#0B0B0D] px-3 text-xs font-bold text-white transition-colors hover:bg-[#27272A]"
                    >
                      Unduh PDF
                    </a>
                    <a
                      href={`/guide/${role.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg border border-[#0B0B0D]/20 bg-white px-3 text-xs font-semibold text-[#0B0B0D] transition-colors hover:bg-[#F6F6F5]"
                    >
                      Lihat Diagram
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : guides.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#0B0B0D]/20 bg-white p-12 text-center">
          <p className="text-sm font-semibold text-[#0B0B0D]">
            Belum ada SOP database untuk jabatan Anda saat ini.
          </p>
          <p className="mt-1 text-xs text-[#4B4B52]">
            Gunakan tab Handbook &amp; PDF di atas untuk melihat panduan resmi dan arah komunikasi.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#0B0B0D]/10 overflow-hidden rounded-xl border border-[#0B0B0D]/12 bg-white">
          {guides.map((guide, index) => (
            <article key={guide.id} className="p-6">
              <div className="mb-3 flex items-center gap-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#0B0B0D] text-xs font-bold text-white">
                  {index + 1}
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#0B0B0D]">{guide.title}</h2>
                  {guide.job_positions && (
                    <span className="mt-0.5 inline-block rounded bg-[#F6F6F5] px-2 py-0.5 text-[11px] font-semibold text-[#4B4B52]">
                      {guide.job_positions.title}
                    </span>
                  )}
                </div>
              </div>

              <div className="pl-0 text-sm leading-relaxed whitespace-pre-wrap text-[#27272A] sm:pl-11">
                {guide.content}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
