import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMember } from '../../context/MemberContext'
import type { JobBrief } from '../../types/member'

export function MissionsPage() {
  const { briefs, acceptBrief } = useMember()
  const navigate = useNavigate()

  const availableMissions = briefs.filter(b => b.status === 'available')
  const inProgressMissions = briefs.filter(b => b.status === 'in_progress')
  const pendingMissions = briefs.filter(b => b.status === 'pending_review')
  const completedMissions = briefs.filter(b => b.status === 'completed')

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="font-(--font-display) text-3xl text-white">Job Briefs & Missions</h1>
        <p className="text-sm text-white/50 mt-2 max-w-2xl">
          Complete assigned tasks and submit your work for review to earn EXP and RVC.
        </p>
      </div>

      {inProgressMissions.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold tracking-widest text-[#d0b06f] uppercase mb-4 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#d0b06f] animate-pulse"></span>
            Active Missions
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {inProgressMissions.map(mission => (
              <MissionCard 
                key={mission.id} 
                mission={mission} 
                onAction={() => navigate(`/missions/${mission.id}`)}
                actionLabel="Enter Mission Forum"
                isNavigable
              />
            ))}
          </div>
        </section>
      )}

      {pendingMissions.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold tracking-widest text-blue-400 uppercase mb-4">
            Pending Review
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {pendingMissions.map(mission => (
              <MissionCard 
                key={mission.id} 
                mission={mission} 
                isPending
              />
            ))}
          </div>
        </section>
      )}

      {availableMissions.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold tracking-widest text-white/70 uppercase mb-4">
            Available Missions
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {availableMissions.map(mission => (
              <MissionCard 
                key={mission.id} 
                mission={mission} 
                onAction={() => acceptBrief(mission.id)}
                actionLabel="Accept Mission"
                isAcceptable
              />
            ))}
          </div>
        </section>
      )}

      {completedMissions.length > 0 && (
        <section className="opacity-60">
          <h2 className="text-sm font-semibold tracking-widest text-white/40 uppercase mb-4">
            Completed
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {completedMissions.map(mission => (
              <MissionCard key={mission.id} mission={mission} isCompleted />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function MissionCard({ mission, onAction, actionLabel, isCompleted = false, isPending = false, isSubmittable = false, isAcceptable = false, isNavigable = false }: {
  mission: JobBrief
  onAction?: (link?: string) => void
  actionLabel?: string
  isCompleted?: boolean
  isPending?: boolean
  isSubmittable?: boolean
  isAcceptable?: boolean
  isNavigable?: boolean
}) {
  const [link, setLink] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (onAction) {
      if (isSubmittable && link.trim()) {
        onAction(link.trim())
      } else if (!isSubmittable) {
        onAction()
      }
    }
  }

  return (
    <div className={`p-6 rounded-3xl border transition-all ${isCompleted ? 'bg-white/2 border-white/5' : isPending ? 'bg-blue-500/5 border-blue-500/20' : 'bg-white/5 border-white/10 hover:border-[#d0b06f]/40'}`}>
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="font-semibold text-lg text-white mb-1">{mission.title}</h3>
          <span className="text-xs font-medium tracking-widest text-white/40 uppercase">
            Due: {mission.deadline}
          </span>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="text-xs font-bold tracking-widest text-green-400 bg-green-400/10 px-2 py-1 rounded-md">
            +{mission.rewardExp} EXP
          </span>
          <span className="text-[10px] tracking-wider text-[#d0b06f] bg-[#d0b06f]/10 px-2 py-1 rounded-md">
            +RVC {mission.rewardRVC}
          </span>
        </div>
      </div>
      
      <p className="text-sm text-white/60 mb-6 leading-relaxed">
        {mission.description}
      </p>

      {isCompleted ? (
        <div className="text-sm font-semibold text-[#d0b06f] flex items-center gap-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M20 6L9 17l-5-5"/></svg>
          Mission Completed
        </div>
      ) : isPending ? (
        <div className="text-sm font-semibold text-blue-400 flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse"></div>
            Pending Executive Review
          </div>
          {mission.submissionLink && (
            <a href={mission.submissionLink} target="_blank" rel="noreferrer" className="text-xs underline opacity-80 hover:opacity-100">
              View Submitted Work
            </a>
          )}
        </div>
      ) : isSubmittable ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input 
            type="url" 
            placeholder="Paste Google Drive / Document link here..." 
            required
            value={link}
            onChange={(e) => setLink(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none focus:border-[#d0b06f] focus:ring-1 focus:ring-[#d0b06f]"
          />
          <button 
            type="submit"
            className="w-full py-3 rounded-xl bg-white/10 text-sm font-semibold text-white hover:bg-white hover:text-black transition-colors"
          >
            {actionLabel}
          </button>
        </form>
      ) : (isAcceptable || isNavigable) ? (
        <button 
          onClick={() => onAction && onAction()}
          className="w-full py-3 rounded-xl bg-[#d0b06f] text-sm font-semibold text-black hover:bg-[#d0b06f]/80 transition-colors"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  )
}
