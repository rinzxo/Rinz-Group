import { useState, useEffect, useRef } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { useMember } from '../../context/MemberContext'
import { useUI } from '../../context/UIContext'
import { supabase } from '../../services/supabase'
import { uploadToCloudinary } from '../../services/cloudinary'
import { fetchWorkTimeLogs, logWorkTime } from '../../services/psa'
import type { MissionMessage, ObjectiveHistory } from '../../types/member'
import type { WorkTimeLog } from '../../types/psa'

export function MissionForumPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { profile, briefs, submitBrief, refreshProfile } = useMember()
  const { showAlert } = useUI()
  const mission = briefs.find((b) => b.id === id)

  const [messages, setMessages] = useState<MissionMessage[]>([])
  const [objectiveHistory, setObjectiveHistory] = useState<ObjectiveHistory[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [isSending, setIsSending] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  const [isEditingObjective, setIsEditingObjective] = useState(false)
  const [newObjectiveText, setNewObjectiveText] = useState('')
  const [submitLink, setSubmitLink] = useState('')
  const [timeLogs, setTimeLogs] = useState<WorkTimeLog[]>([])
  const [logHours, setLogHours] = useState('1')
  const [logNote, setLogNote] = useState('')
  const [isLoggingTime, setIsLoggingTime] = useState(false)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const canEditObjective =
    profile &&
    (profile.appRole === 'holding_admin' ||
      profile.appRole === 'unit_lead' ||
      profile.position?.category === 'C-Suite')

  useEffect(() => {
    if (id && profile) {
      void fetchMissionData()

      const channel = supabase
        .channel(`mission_chat_${id}`)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'mission_messages', filter: `mission_id=eq.${id}` },
          (payload) => {
            const newMsg = payload.new as MissionMessage
            if (newMsg.sender_id !== profile.id) {
              void fetchMessages()
            }
          }
        )
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'mission_objective_history', filter: `mission_id=eq.${id}` },
          () => {
            void fetchHistory()
          }
        )
        .subscribe()

      return () => {
        void supabase.removeChannel(channel)
      }
    }
  }, [id, profile])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const fetchMissionData = async () => {
    setIsLoading(true)
    await Promise.all([fetchMessages(), fetchHistory(), fetchMissionTimeLogs()])
    setIsLoading(false)
  }

  const fetchMissionTimeLogs = async () => {
    if (!id) return
    try {
      const logs = await fetchWorkTimeLogs({ missionId: id })
      setTimeLogs(logs)
    } catch {
      // Optional table before phase 3 SQL is applied
    }
  }

  const handleLogMissionTime = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile || !mission || Number(logHours) <= 0) return
    setIsLoggingTime(true)
    try {
      await logWorkTime({
        employee_id: profile.id,
        mission_id: mission.id,
        ticket_id: mission.ticketId || null,
        account_id: mission.accountId || null,
        contract_id: mission.contractId || null,
        hours: Number(logHours),
        is_billable: !!mission.accountId,
        hourly_cost_idr: profile.hourlyCostIdr || 100000,
        billable_rate_idr: mission.billableRateIdr || 250000,
        notes: logNote.trim() || `Pengerjaan ${mission.title}`,
      })
      setLogNote('')
      await fetchMissionTimeLogs()
    } catch (err: any) {
      await showAlert('Gagal mencatat timesheet: ' + err.message, 'Error')
    } finally {
      setIsLoggingTime(false)
    }
  }

  const fetchMessages = async () => {
    const { data } = await supabase
      .from('mission_messages')
      .select('*, employee_profiles(name, avatar_url, job_positions(title))')
      .eq('mission_id', id)
      .order('created_at', { ascending: true })
    if (data) setMessages(data as any)
  }

  const fetchHistory = async () => {
    const { data } = await supabase
      .from('mission_objective_history')
      .select('*, employee_profiles(name)')
      .eq('mission_id', id)
      .order('created_at', { ascending: false })
    if (data) setObjectiveHistory(data as any)
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if ((!newMessage.trim() && !imageFile) || !profile || !id || isSending) return

    setIsSending(true)
    const msg = newMessage.trim()
    const fileToSend = imageFile

    try {
      let uploadedImageUrl = null
      if (fileToSend) {
        uploadedImageUrl = await uploadToCloudinary(fileToSend)
      }

      const { error } = await supabase.from('mission_messages').insert([
        {
          mission_id: id,
          sender_id: profile.id,
          content: msg || 'Sent an image',
          image_url: uploadedImageUrl,
        },
      ])

      if (error) throw error
      setNewMessage('')
      setImageFile(null)
      await fetchMessages()
    } catch (error: any) {
      await showAlert('Gagal mengirim pesan: ' + error.message, 'Error')
    } finally {
      setIsSending(false)
    }
  }

  const handleUpdateObjective = async () => {
    if (!newObjectiveText.trim() || !mission || !profile) return
    setIsLoading(true)

    try {
      await supabase.from('mission_objective_history').insert([
        {
          mission_id: mission.id,
          old_description: mission.description,
          changed_by: profile.id,
        },
      ])

      const { error } = await supabase
        .from('job_briefs')
        .update({ description: newObjectiveText.trim() })
        .eq('id', mission.id)

      if (error) throw error

      await refreshProfile()
      setIsEditingObjective(false)
    } catch (err: any) {
      await showAlert('Gagal memperbarui objektif: ' + err.message, 'Error')
    } finally {
      setIsLoading(false)
    }
  }

  if (!mission) {
    return (
      <div className="rounded-[24px] border border-[#0B0B0D]/10 bg-white p-8 text-sm font-medium text-[#0B0B0D]">
        Misi tidak ditemukan atau Anda tidak memiliki akses.
      </div>
    )
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-[1320px] flex-col gap-6 overflow-y-auto pb-8 md:h-[calc(100vh-6rem)] lg:flex-row lg:overflow-hidden lg:pb-0">
      {/* LEFT PANEL */}
      <div className="flex w-full shrink-0 flex-col gap-5 lg:w-[360px] lg:overflow-y-auto lg:pr-1">
        <button
          type="button"
          onClick={() => navigate('/missions')}
          className="inline-flex min-h-[40px] w-fit items-center gap-2 rounded-full border border-[#0B0B0D]/15 bg-white px-4 py-1.5 text-xs font-semibold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white"
        >
          &lt; Kembali ke Missions
        </button>

        <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-[#0B0B0D] px-3 py-1 text-[11px] font-bold uppercase text-white">
              {mission.status.replace('_', ' ')}
            </span>
            <span className="text-xs text-[#71717A]">Tenggat: {mission.deadline}</span>
          </div>

          <h1 className="mt-4 text-xl font-bold text-[#0B0B0D]">{mission.title}</h1>
          {mission.ticketId && (
            <Link
              to={`/tickets/${mission.ticketId}`}
              className="mt-2 inline-flex items-center rounded-md bg-[#F6F6F5] px-2.5 py-1 text-xs font-bold text-[#1E40AF] hover:underline"
            >
              Lihat Tiket Sumber PSA
            </Link>
          )}

          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-[#52525B]">Objektif Misi</h2>
              {canEditObjective && !isEditingObjective && (
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingObjective(true)
                    setNewObjectiveText(mission.description || '')
                  }}
                  className="rounded-full bg-[#F2F2F4] px-3 py-1 text-xs font-semibold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white"
                >
                  Edit
                </button>
              )}
            </div>

            {isEditingObjective ? (
              <div className="space-y-3">
                <textarea
                  value={newObjectiveText}
                  onChange={(e) => setNewObjectiveText(e.target.value)}
                  className="min-h-[120px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] p-3 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                  placeholder="Tulis objektif misi..."
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingObjective(false)}
                    className="min-h-[40px] flex-1 rounded-full border border-[#0B0B0D]/20 text-xs font-semibold text-[#0B0B0D]"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleUpdateObjective()}
                    className="min-h-[40px] flex-1 rounded-full bg-[#0B0B0D] text-xs font-bold text-white"
                  >
                    Simpan
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#F2F2F4] p-4 text-sm leading-relaxed whitespace-pre-wrap text-[#27272A]">
                {mission.description || 'Belum ada deskripsi objektif.'}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 border-t border-[#0B0B0D]/8 pt-4">
              <div className="rounded-2xl bg-[#F2F2F4] p-3 text-center">
                <span className="block text-[11px] text-[#71717A]">Reward EXP</span>
                <span className="text-sm font-bold text-[#0B0B0D]">+{mission.rewardExp}</span>
              </div>
              <div className="rounded-2xl bg-[#0B0B0D] p-3 text-center text-white">
                <span className="block text-[11px] text-white/65">Insentif</span>
                <span className="text-sm font-bold">
                  Rp {mission.rewardIdr.toLocaleString('id-ID')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {mission.status === 'in_progress' && (
          <div className="rounded-xl border border-[#0B0B0D]/10 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-bold text-[#4B4B52]">Timesheet Jam Kerja</h2>
              <span className="text-xs font-bold text-[#0B0B0D]">
                {timeLogs.reduce((s, l) => s + Number(l.hours || 0), 0).toFixed(1)} jam
              </span>
            </div>
            <form onSubmit={handleLogMissionTime} className="space-y-2.5 text-xs">
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  aria-label="Jam kerja"
                  value={logHours}
                  onChange={(e) => setLogHours(e.target.value)}
                  className="min-h-[40px] w-20 rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] px-2.5 text-sm font-bold"
                />
                <input
                  type="text"
                  value={logNote}
                  onChange={(e) => setLogNote(e.target.value)}
                  placeholder="Catatan progres..."
                  className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 focus:bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={isLoggingTime}
                className="min-h-[38px] w-full rounded-lg border border-[#0B0B0D]/20 bg-[#F6F6F5] text-xs font-bold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white"
              >
                {isLoggingTime ? 'Menyimpan...' : 'Catat Jam ke ERP'}
              </button>
            </form>
          </div>
        )}

        {mission.status === 'in_progress' && (
          <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6">
            <h2 className="mb-3 text-xs font-bold text-[#52525B]">Kirim Hasil Misi</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void submitBrief(mission.id, submitLink)
                navigate('/missions')
              }}
              className="space-y-3"
            >
              <label htmlFor="mission-submit-link" className="sr-only">
                Link hasil kerja
              </label>
              <input
                id="mission-submit-link"
                type="url"
                required
                value={submitLink}
                onChange={(e) => setSubmitLink(e.target.value)}
                placeholder="Tempel link Google Drive / Dokumen..."
                className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-3.5 py-2 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
              />
              <button
                type="submit"
                className="min-h-[44px] w-full rounded-full bg-[#0B0B0D] py-2.5 text-xs font-bold text-white hover:bg-[#27272A]"
              >
                Kirim untuk Review
              </button>
            </form>
          </div>
        )}

        {objectiveHistory.length > 0 && (
          <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6">
            <h2 className="mb-4 text-xs font-bold text-[#52525B]">Riwayat Perubahan Objektif</h2>
            <div className="space-y-3">
              {objectiveHistory.map((hist) => (
                <div key={hist.id} className="border-l-2 border-[#0B0B0D]/20 pl-3">
                  <p className="text-[11px] text-[#71717A]">
                    {hist.employee_profiles?.name} | {new Date(hist.created_at).toLocaleDateString('id-ID')}
                  </p>
                  <p className="mt-0.5 text-xs text-[#52525B] line-through">{hist.old_description}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* RIGHT PANEL: FORUM */}
      <div className="flex min-h-[480px] flex-1 flex-col overflow-hidden rounded-[24px] border border-[#0B0B0D]/8 bg-white lg:min-h-0">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#0B0B0D]/8 px-6">
          <h2 className="text-sm font-bold text-[#0B0B0D]">Forum Diskusi Misi</h2>
          <span className="rounded-full bg-[#F2F2F4] px-3 py-1 text-[11px] font-bold text-[#0B0B0D]">
            Live
          </span>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto bg-[#F2F2F4]/40 p-5">
          {isLoading ? (
            <p className="text-center text-xs text-[#71717A]">Memuat diskusi...</p>
          ) : messages.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-[#71717A]">
              Belum ada pesan. Mulai diskusi misi di bawah.
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.sender_id === profile?.id
              const posTitle = msg.employee_profiles?.job_positions?.title || 'Member'
              return (
                <div key={msg.id} className={`flex gap-3 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                  {!isMine && (
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#0B0B0D] text-xs font-bold text-white">
                      {msg.employee_profiles?.avatar_url ? (
                        <img src={msg.employee_profiles.avatar_url} className="h-full w-full object-cover" alt="" />
                      ) : (
                        msg.employee_profiles?.name.charAt(0)
                      )}
                    </div>
                  )}
                  <div className={`max-w-[75%] ${isMine ? 'text-right' : 'text-left'}`}>
                    {!isMine && (
                      <div className="mb-1 flex items-baseline gap-2">
                        <span className="text-xs font-bold text-[#0B0B0D]">
                          {msg.employee_profiles?.name}
                        </span>
                        <span className="text-[10px] font-medium text-[#71717A]">{posTitle}</span>
                      </div>
                    )}

                    <div
                      className={`inline-block rounded-2xl px-4 py-2.5 text-sm ${
                        isMine
                          ? 'rounded-tr-sm bg-[#0B0B0D] text-white'
                          : 'rounded-tl-sm border border-[#0B0B0D]/8 bg-white text-[#0B0B0D]'
                      }`}
                    >
                      {msg.image_url && (
                        <div className="-mx-2 -mt-1 mb-2 overflow-hidden rounded-xl">
                          <a href={msg.image_url} target="_blank" rel="noreferrer">
                            <img src={msg.image_url} alt="Lampiran" className="max-h-64 max-w-full object-cover" />
                          </a>
                        </div>
                      )}
                      {msg.content !== 'Sent an image' && <div>{msg.content}</div>}
                    </div>
                    <div className="mt-1 text-[10px] text-[#71717A]">
                      {new Date(msg.created_at).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                </div>
              )
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="shrink-0 border-t border-[#0B0B0D]/8 bg-white p-4">
          {imageFile && (
            <div className="mb-2 flex items-center justify-between rounded-xl bg-[#F2F2F4] px-3 py-2 text-xs text-[#0B0B0D]">
              <span className="truncate">{imageFile.name}</span>
              <button
                type="button"
                onClick={() => setImageFile(null)}
                className="ml-2 font-bold text-[#52525B] hover:text-[#0B0B0D]"
              >
                Hapus
              </button>
            </div>
          )}
          <form onSubmit={handleSendMessage} className="flex gap-2">
            <input
              type="file"
              accept="image/*"
              className="hidden"
              ref={fileInputRef}
              onChange={(e) => {
                if (e.target.files?.[0]) setImageFile(e.target.files[0])
              }}
            />
            <button
              type="button"
              aria-label="Lampirkan gambar"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#0B0B0D]/15 bg-[#F2F2F4] text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
              </svg>
            </button>
            <label htmlFor="forum-message-input" className="sr-only">
              Tulis pesan forum
            </label>
            <input
              id="forum-message-input"
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Tulis pesan diskusi..."
              className="min-h-[44px] flex-1 rounded-full border border-[#0B0B0D]/15 bg-[#F2F2F4] px-4 py-2 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
            />
            <button
              type="submit"
              disabled={(!newMessage.trim() && !imageFile) || isSending}
              className="min-h-[44px] rounded-full bg-[#0B0B0D] px-5 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-50"
            >
              {isSending ? '...' : 'Kirim'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
