import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMember } from '../../context/MemberContext'
import type { JobBrief } from '../../types/member'

type MissionFilter = 'all' | 'in_progress' | 'available' | 'pending_review' | 'completed'

export function MissionsPage() {
  const { briefs, acceptBrief } = useMember()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<MissionFilter>('all')

  const inProgressMissions = briefs.filter((b) => b.status === 'in_progress')
  const availableMissions = briefs.filter((b) => b.status === 'available')
  const pendingMissions = briefs.filter((b) => b.status === 'pending_review')
  const completedMissions = briefs.filter((b) => b.status === 'completed')

  const filterChips: { id: MissionFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Semua', count: briefs.length },
    { id: 'in_progress', label: 'Aktif', count: inProgressMissions.length },
    { id: 'available', label: 'Tersedia', count: availableMissions.length },
    { id: 'pending_review', label: 'Review', count: pendingMissions.length },
    { id: 'completed', label: 'Selesai', count: completedMissions.length },
  ]

  const visibleBriefs = filter === 'all' ? briefs : briefs.filter((b) => b.status === filter)

  return (
    <div className="mx-auto max-w-[1320px] space-y-8">
      <header className="flex flex-col gap-5 border-b border-[#0B0B0D]/10 pb-7 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0B0B0D]">
            Job Briefs & Missions
          </h1>
          <p className="mt-1.5 text-sm text-[#52525B]">
            Selesaikan misi yang ditugaskan dan kirim hasil kerja untuk mendapatkan EXP dan insentif.
          </p>
        </div>

        <div role="tablist" aria-label="Filter status misi" className="flex flex-wrap gap-2">
          {filterChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              role="tab"
              aria-selected={filter === chip.id}
              onClick={() => setFilter(chip.id)}
              className={`min-h-[44px] rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                filter === chip.id
                  ? 'bg-[#0B0B0D] text-white'
                  : 'border border-[#0B0B0D]/12 bg-white text-[#27272A] hover:border-[#0B0B0D]/40'
              }`}
            >
              {chip.label} ({chip.count})
            </button>
          ))}
        </div>
      </header>

      {visibleBriefs.length === 0 ? (
        <div className="rounded-[24px] border border-dashed border-[#0B0B0D]/15 bg-white p-12 text-center">
          <p className="text-sm font-semibold text-[#0B0B0D]">
            Tidak ada misi pada kategori ini.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleBriefs.map((mission) => (
            <MissionCard
              key={mission.id}
              mission={mission}
              onEnterForum={() => navigate(`/missions/${mission.id}`)}
              onAccept={() => void acceptBrief(mission.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function MissionCard({
  mission,
  onEnterForum,
  onAccept,
}: {
  mission: JobBrief
  onEnterForum: () => void
  onAccept: () => void
}) {
  const isInProgress = mission.status === 'in_progress'
  const isCompleted = mission.status === 'completed'
  const isPending = mission.status === 'pending_review'
  const isAvailable = mission.status === 'available'

  const statusLabel = isInProgress
    ? 'Aktif'
    : isPending
      ? 'Menunggu Review'
      : isCompleted
        ? 'Selesai'
        : 'Tersedia'

  return (
    <article
      className={`flex flex-col justify-between rounded-[24px] p-6 transition-all ${
        isInProgress
          ? 'on-dark bg-[#0B0B0D] text-white'
          : isCompleted
            ? 'border border-[#0B0B0D]/8 bg-white/70 text-[#52525B]'
            : 'border border-[#0B0B0D]/8 bg-white text-[#0B0B0D]'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-bold ${
              isInProgress
                ? 'bg-white/15 text-white'
                : 'bg-[#F2F2F4] text-[#0B0B0D]'
            }`}
          >
            {statusLabel}
          </span>
          <div className="flex items-center gap-1.5">
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                isInProgress ? 'bg-white text-[#0B0B0D]' : 'bg-[#F2F2F4] text-[#0B0B0D]'
              }`}
            >
              +{mission.rewardExp} EXP
            </span>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                isInProgress ? 'bg-white/15 text-white' : 'bg-[#0B0B0D] text-white'
              }`}
            >
              Rp {mission.rewardIdr.toLocaleString('id-ID')}
            </span>
          </div>
        </div>

        <h2 className="mt-4 text-lg font-bold leading-snug">{mission.title}</h2>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <p
            className={`text-xs font-medium ${
              isInProgress ? 'text-white/65' : 'text-[#4B4B52]'
            }`}
          >
            Tenggat: {mission.deadline}
          </p>
          {mission.ticketId && (
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                isInProgress ? 'bg-white/20 text-white' : 'bg-[#EFF6FF] text-[#1E40AF]'
              }`}
            >
              Tiket PSA
            </span>
          )}
        </div>

        <p
          className={`mt-4 line-clamp-3 text-sm leading-relaxed ${
            isInProgress ? 'text-white/80' : 'text-[#52525B]'
          }`}
        >
          {mission.description}
        </p>
      </div>

      <div className="mt-6 pt-4">
        {isInProgress && (
          <button
            type="button"
            onClick={onEnterForum}
            className="min-h-[44px] w-full rounded-full bg-white px-4 py-2.5 text-xs font-bold text-[#0B0B0D] hover:bg-white/90"
          >
            Buka Forum Misi
          </button>
        )}

        {isAvailable && (
          <button
            type="button"
            onClick={onAccept}
            className="min-h-[44px] w-full rounded-full bg-[#0B0B0D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#27272A]"
          >
            Ambil Misi
          </button>
        )}

        {isPending && (
          <div className="flex items-center justify-between rounded-2xl bg-[#F2F2F4] px-4 py-3 text-xs font-semibold text-[#0B0B0D]">
            <span>Menunggu Review Admin</span>
            {mission.submissionLink && (
              <a
                href={mission.submissionLink}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2"
              >
                Lihat Bukti
              </a>
            )}
          </div>
        )}

        {isCompleted && (
          <div className="rounded-2xl bg-[#F2F2F4] px-4 py-3 text-center text-xs font-bold text-[#0B0B0D]">
            Misi Selesai
          </div>
        )}
      </div>
    </article>
  )
}
