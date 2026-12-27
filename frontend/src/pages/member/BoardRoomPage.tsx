import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, X } from '@phosphor-icons/react'
import { useMember } from '../../context/MemberContext'
import { useUI } from '../../context/UIContext'
import { supabase } from '../../services/supabase'

type BoardMember = {
  id: string
  name: string
  title: string
  category: string
  sharePct: number
  avatarUrl: string | null
}

type BoardProposal = {
  id: string
  title: string
  summary: string
  category: 'kebijakan' | 'anggaran' | 'ekspansi' | 'struktur' | 'lainnya'
  voting_mode: 'headcount' | 'equity'
  status: 'open' | 'approved' | 'rejected' | 'closed'
  created_by: string
  created_at: string
  creator?: { name: string } | null
}

type BoardVote = {
  id: string
  proposal_id: string
  voter_id: string
  choice: 'approve' | 'reject' | 'abstain'
  weight_pct: number
  note: string
  updated_at: string
}

type BoardMessage = {
  id: string
  proposal_id: string | null
  sender_id: string
  content: string
  created_at: string
  employee_profiles?: {
    name: string
    job_positions?: { title: string } | { title: string }[] | null
  } | null
}

const getPosTitle = (pos: { title: string } | { title: string }[] | null | undefined) =>
  !pos ? '' : Array.isArray(pos) ? pos[0]?.title || '' : pos.title

const shortLabel = (s: string, max: number) =>
  s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`

export function BoardRoomPage() {
  const { profile } = useMember()
  const { showAlert, showConfirm } = useUI()

  const [members, setMembers] = useState<BoardMember[]>([])
  const [proposals, setProposals] = useState<BoardProposal[]>([])
  const [selectedProposalId, setSelectedProposalId] = useState<string | null>(null)
  const [votes, setVotes] = useState<BoardVote[]>([])
  const [messages, setMessages] = useState<BoardMessage[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [setupError, setSetupError] = useState<string | null>(null)

  const [hoveredMemberId, setHoveredMemberId] = useState<string | null>(null)
  const [voteNote, setVoteNote] = useState('')
  const [msgInput, setMsgInput] = useState('')
  const [isBusy, setIsBusy] = useState(false)

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [form, setForm] = useState({
    title: '',
    summary: '',
    category: 'kebijakan' as BoardProposal['category'],
    voting_mode: 'headcount' as BoardProposal['voting_mode'],
  })

  const chatEndRef = useRef<HTMLDivElement>(null)

  const isBoardEligible =
    !!profile &&
    (profile.appRole === 'holding_admin' ||
      profile.position?.category === 'C-Suite' ||
      (profile.sharePct ?? 0) > 0)

  const activeProposal = useMemo(
    () => proposals.find((p) => p.id === selectedProposalId) || null,
    [proposals, selectedProposalId]
  )

  useEffect(() => {
    if (profile && isBoardEligible) {
      void loadInitial()
    } else {
      setIsLoading(false)
    }
  }, [profile?.id, isBoardEligible])

  useEffect(() => {
    if (!isCreateOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCreateOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isCreateOpen])

  useEffect(() => {
    if (!profile || !isBoardEligible || setupError) return
    void loadProposalDetails(selectedProposalId)

    const ch = supabase
      .channel(`board_room_${selectedProposalId || 'general'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'board_votes' }, () => {
        void loadProposalDetails(selectedProposalId)
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'board_messages' }, () => {
        void loadProposalDetails(selectedProposalId)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'board_proposals' }, () => {
        void loadProposalsOnly()
      })
      .subscribe()

    return () => {
      void supabase.removeChannel(ch)
    }
  }, [selectedProposalId, profile?.id, isBoardEligible, setupError])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  const loadInitial = async () => {
    setIsLoading(true)
    setSetupError(null)
    try {
      const [empRes, eqRes, propRes] = await Promise.all([
        supabase
          .from('employee_profiles')
          .select('id, name, avatar_url, app_role, job_positions(title, category)')
          .eq('is_approved', true)
          .neq('app_role', 'client'),
        supabase.from('equity_holdings').select('employee_id, holder_name, share_pct'),
        supabase
          .from('board_proposals')
          .select('*, creator:employee_profiles!board_proposals_created_by_fkey(name)')
          .order('created_at', { ascending: false }),
      ])

      if (propRes.error) {
        setSetupError(
          propRes.error.message.includes('does not exist')
            ? 'Tabel Board of Executive belum dibuat di Supabase. Jalankan supabase_board_of_executive.sql terlebih dahulu.'
            : propRes.error.message
        )
        setIsLoading(false)
        return
      }

      const eqRows = eqRes.data || []
      const boardList: BoardMember[] = (empRes.data || [])
        .map((e: any) => {
          const pos = Array.isArray(e.job_positions) ? e.job_positions[0] : e.job_positions
          const sharePct = eqRows
            .filter(
              (r: any) =>
                r.employee_id === e.id ||
                (r.holder_name &&
                  e.name &&
                  r.holder_name.trim().toLowerCase() === e.name.trim().toLowerCase())
            )
            .reduce((s: number, r: any) => s + Number(r.share_pct || 0), 0)

          const eligible =
            pos?.category === 'C-Suite' ||
            e.app_role === 'holding_admin' ||
            sharePct > 0

          if (!eligible) return null
          return {
            id: e.id,
            name: e.name,
            title: pos?.title || (sharePct > 0 ? 'Pemegang Saham' : 'Executive'),
            category: pos?.category || 'Holding',
            sharePct,
            avatarUrl: e.avatar_url,
          }
        })
        .filter(Boolean) as BoardMember[]

      // Sort by sharePct desc then CEO/title
      boardList.sort((a, b) => b.sharePct - a.sharePct || a.name.localeCompare(b.name))
      setMembers(boardList)

      const loadedProps = (propRes.data || []) as unknown as BoardProposal[]
      setProposals(loadedProps)
      if (!selectedProposalId && loadedProps.length > 0) {
        setSelectedProposalId(loadedProps[0].id)
      }
    } catch (err: any) {
      setSetupError(err?.message || 'Gagal memuat ruang Board of Executive.')
    } finally {
      setIsLoading(false)
    }
  }

  const loadProposalsOnly = async () => {
    const { data } = await supabase
      .from('board_proposals')
      .select('*, creator:employee_profiles!board_proposals_created_by_fkey(name)')
      .order('created_at', { ascending: false })
    if (data) setProposals(data as unknown as BoardProposal[])
  }

  const loadProposalDetails = async (proposalId: string | null) => {
    const msgQuery = supabase
      .from('board_messages')
      .select('*, employee_profiles(name, job_positions(title))')
      .order('created_at', { ascending: true })

    const filteredMsgQuery = proposalId
      ? msgQuery.eq('proposal_id', proposalId)
      : msgQuery.is('proposal_id', null)

    const [votesRes, msgsRes] = await Promise.all([
      proposalId
        ? supabase.from('board_votes').select('*').eq('proposal_id', proposalId)
        : Promise.resolve({ data: [] as BoardVote[] }),
      filteredMsgQuery,
    ])

    setVotes((votesRes.data || []) as BoardVote[])
    setMessages((msgsRes.data || []) as unknown as BoardMessage[])
  }

  const handleCreateProposal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile || !form.title.trim()) return
    setIsBusy(true)
    try {
      const { data, error } = await supabase
        .from('board_proposals')
        .insert([
          {
            title: form.title.trim(),
            summary: form.summary.trim(),
            category: form.category,
            voting_mode: form.voting_mode,
            created_by: profile.id,
          },
        ])
        .select('*, creator:employee_profiles!board_proposals_created_by_fkey(name)')
        .single()
      if (error) throw error
      if (data) {
        const created = data as unknown as BoardProposal
        setProposals((prev) => [created, ...prev])
        setSelectedProposalId(created.id)
      }
      setIsCreateOpen(false)
      setForm({ title: '', summary: '', category: 'kebijakan', voting_mode: 'headcount' })
    } catch (err: any) {
      await showAlert('Gagal membuat usulan: ' + err.message, 'Error')
    } finally {
      setIsBusy(false)
    }
  }

  const handleCastVote = async (choice: 'approve' | 'reject' | 'abstain') => {
    if (!profile || !activeProposal || activeProposal.status !== 'open') return
    setIsBusy(true)
    try {
      const { error } = await supabase.from('board_votes').upsert(
        {
          proposal_id: activeProposal.id,
          voter_id: profile.id,
          choice,
          weight_pct: profile.sharePct ?? 0,
          note: voteNote.trim(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'proposal_id,voter_id' }
      )
      if (error) throw error
      setVoteNote('')
      await loadProposalDetails(activeProposal.id)
    } catch (err: any) {
      await showAlert('Gagal menyimpan suara: ' + err.message, 'Error')
    } finally {
      setIsBusy(false)
    }
  }

  const handleFinalizeProposal = async (status: 'approved' | 'rejected') => {
    if (!activeProposal) return
    const ok = await showConfirm(
      `Tetapkan keputusan "${activeProposal.title}" sebagai ${status === 'approved' ? 'DISETUJUI' : 'DITOLAK'}? Voting akan ditutup.`,
      'Finalisasi Keputusan Board'
    )
    if (!ok) return
    setIsBusy(true)
    try {
      const { error } = await supabase
        .from('board_proposals')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', activeProposal.id)
      if (error) throw error
      await loadProposalsOnly()
    } catch (err: any) {
      await showAlert('Gagal memfinalisasi: ' + err.message, 'Error')
    } finally {
      setIsBusy(false)
    }
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile || !msgInput.trim()) return
    setIsBusy(true)
    try {
      const { error } = await supabase.from('board_messages').insert([
        {
          proposal_id: selectedProposalId,
          sender_id: profile.id,
          content: msgInput.trim(),
        },
      ])
      if (error) throw error
      setMsgInput('')
      await loadProposalDetails(selectedProposalId)
    } catch (err: any) {
      await showAlert('Gagal mengirim pesan: ' + err.message, 'Error')
    } finally {
      setIsBusy(false)
    }
  }

  if (!isBoardEligible) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-[#0B0B0D]/12 bg-white p-8 text-center">
        <h1 className="text-lg font-bold text-[#0B0B0D]">Akses Terbatas: Board of Executive</h1>
        <p className="mt-2 text-xs leading-relaxed text-[#4B4B52]">
          Ruang ini hanya dapat diakses oleh jajaran C-Suite, Holding Admin, dan Pemegang Saham Rinz Group.
        </p>
      </div>
    )
  }

  const voteByMemberId = new Map(votes.map((v) => [v.voter_id, v]))
  const myVote = profile ? voteByMemberId.get(profile.id) : undefined

  const approveCount = votes.filter((v) => v.choice === 'approve').length
  const rejectCount = votes.filter((v) => v.choice === 'reject').length
  const abstainCount = votes.filter((v) => v.choice === 'abstain').length

  const approveEquity = votes
    .filter((v) => v.choice === 'approve')
    .reduce((s, v) => s + Number(v.weight_pct || 0), 0)
  const rejectEquity = votes
    .filter((v) => v.choice === 'reject')
    .reduce((s, v) => s + Number(v.weight_pct || 0), 0)

  const hoveredMember = members.find((m) => m.id === hoveredMemberId) || null

  // Semicircle chamber geometry (180 deg left -> 0 deg right)
  const cx = 360
  const cy = 248
  const radius = 192
  const seatCount = Math.max(members.length, 1)

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <header className="flex flex-col justify-between gap-4 border-b border-[#0B0B0D]/10 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold text-[#4B4B52]">Rinz Group Executive Chamber</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
            Board of Executive
          </h1>
          <p className="mt-1 text-xs text-[#4B4B52]">
            Ruang diskusi strategis dan pemungutan suara kebijakan penting bagi C-Suite &amp; Pemegang Saham.
          </p>
        </div>

        {!setupError && (
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-1.5 self-start rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A]"
          >
            <Plus size={15} weight="bold" aria-hidden="true" />
            Usulkan Kebijakan
          </button>
        )}
      </header>

      {isLoading ? (
        <div className="rounded-xl border border-[#0B0B0D]/10 bg-white p-10 text-center text-sm text-[#4B4B52]">
          Memuat ruang Board of Executive...
        </div>
      ) : setupError ? (
        <div className="rounded-xl border border-[#991B1B]/25 bg-white p-6 text-sm text-[#991B1B]">
          <p className="font-semibold">{setupError}</p>
          <button
            type="button"
            onClick={() => void loadInitial()}
            className="mt-3 min-h-[38px] rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white"
          >
            Coba Lagi
          </button>
        </div>
      ) : (
        <>
          {/* SEMICIRCLE EXECUTIVE CHAMBER */}
          <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#0B0B0D]">
                  Formasi Kursi Dewan ({members.length} Anggota)
                </h2>
                <p className="text-xs text-[#4B4B52]">
                  {activeProposal
                    ? `Menampilkan status suara untuk: ${activeProposal.title}`
                    : 'Pilih usulan kebijakan di bawah untuk melihat status suara tiap posisi.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[#4B4B52]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#0B0B0D]" /> Setuju
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#991B1B]" /> Tolak
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#9CA3AF]" /> Abstain
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full border border-dashed border-[#0B0B0D]/40 bg-white" /> Belum Vote
                </span>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <svg
                viewBox="0 0 720 325"
                className="mx-auto w-full max-w-[740px]"
                role="img"
                aria-label="Diagram setengah lingkaran formasi kursi Board of Executive"
              >
                {/* Semicircle architectural arc */}
                <path
                  d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
                  fill="none"
                  stroke="#0B0B0D"
                  strokeOpacity="0.12"
                  strokeWidth="2"
                  strokeDasharray="6 6"
                />
                <path
                  d={`M ${cx - 115} ${cy} A 115 115 0 0 1 ${cx + 115} ${cy}`}
                  fill="#F6F6F5"
                  stroke="#0B0B0D"
                  strokeOpacity="0.1"
                  strokeWidth="1.5"
                />

                {/* Center podium readout */}
                <text x={cx} y={cy - 54} textAnchor="middle" fill="#4B4B52" fontSize="10" fontWeight="700">
                  {hoveredMember ? hoveredMember.title.toUpperCase() : 'RINZ GROUP BOARD'}
                </text>
                <text x={cx} y={cy - 30} textAnchor="middle" fill="#0B0B0D" fontSize="14" fontWeight="800">
                  {hoveredMember
                    ? shortLabel(hoveredMember.name, 26)
                    : activeProposal
                      ? `${votes.length} / ${members.length} Suara`
                      : `${members.length} Kursi Aktif`}
                </text>
                <text x={cx} y={cy - 10} textAnchor="middle" fill="#4B4B52" fontSize="10.5" fontWeight="600">
                  {hoveredMember
                    ? hoveredMember.sharePct > 0
                      ? `Saham ${hoveredMember.sharePct}%`
                      : hoveredMember.category
                    : activeProposal
                      ? activeProposal.voting_mode === 'equity'
                        ? `Setuju ${approveEquity.toFixed(1)}% · Tolak ${rejectEquity.toFixed(1)}%`
                        : `Setuju ${approveCount} · Tolak ${rejectCount} · Abstain ${abstainCount}`
                      : 'Arahkan ke kursi untuk detail'}
                </text>

                {/* Member seats along the semicircle */}
                {members.map((m, idx) => {
                  const angle =
                    seatCount === 1
                      ? Math.PI / 2
                      : Math.PI - (idx / (seatCount - 1)) * Math.PI
                  const x = cx + Math.cos(angle) * radius
                  const y = cy - Math.sin(angle) * radius
                  const vote = voteByMemberId.get(m.id)

                  const ringColor =
                    vote?.choice === 'approve'
                      ? '#0B0B0D'
                      : vote?.choice === 'reject'
                        ? '#991B1B'
                        : vote?.choice === 'abstain'
                          ? '#9CA3AF'
                          : '#D4D4D8'

                  const fillBg =
                    vote?.choice === 'approve'
                      ? '#0B0B0D'
                      : vote?.choice === 'reject'
                        ? '#991B1B'
                        : '#FFFFFF'

                  const textColor =
                    vote?.choice === 'approve' || vote?.choice === 'reject'
                      ? '#FFFFFF'
                      : '#0B0B0D'

                  return (
                    <g
                      key={m.id}
                      onMouseEnter={() => setHoveredMemberId(m.id)}
                      onMouseLeave={() => setHoveredMemberId(null)}
                      style={{ cursor: 'pointer' }}
                    >
                      <circle
                        cx={x}
                        cy={y}
                        r={24}
                        fill={fillBg}
                        stroke={ringColor}
                        strokeWidth={vote ? 3 : 2}
                        strokeDasharray={vote ? undefined : '4 3'}
                      />
                      <text
                        x={x}
                        y={y + 4}
                        textAnchor="middle"
                        fill={textColor}
                        fontSize="12"
                        fontWeight="800"
                      >
                        {m.name
                          .split(' ')
                          .slice(0, 2)
                          .map((p) => p[0])
                          .join('')
                          .toUpperCase()}
                      </text>
                      <text
                        x={x}
                        y={y + 39}
                        textAnchor="middle"
                        fill="#0B0B0D"
                        fontSize="9.5"
                        fontWeight="700"
                      >
                        {shortLabel(m.name.split(' ')[0], 12)}
                      </text>
                      <text
                        x={x}
                        y={y + 50}
                        textAnchor="middle"
                        fill="#4B4B52"
                        fontSize="8.5"
                        fontWeight="600"
                      >
                        {shortLabel(m.title.replace(/\(.*?\)/g, '').trim(), 22)}
                      </text>
                    </g>
                  )
                })}
              </svg>
            </div>
          </section>

          {/* BOTTOM SPLIT: PROPOSALS & VOTING (LEFT) + DISCUSSION (RIGHT) */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* LEFT: PROPOSALS + VOTING */}
            <div className="space-y-5 lg:col-span-7">
              <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-5">
                <h2 className="mb-3 text-sm font-bold text-[#0B0B0D]">
                  Agenda Kebijakan ({proposals.length})
                </h2>
                {proposals.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#4B4B52]">
                    Belum ada usulan kebijakan. Klik <strong>Usulkan Kebijakan</strong> untuk memulai voting.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {proposals.map((p) => {
                      const selected = p.id === selectedProposalId
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedProposalId(p.id)}
                          className={`flex w-full items-center justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                            selected
                              ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                              : 'border-[#0B0B0D]/10 bg-[#F6F6F5]/60 text-[#0B0B0D] hover:bg-[#F6F6F5]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold">{p.title}</p>
                            <p
                              className={`text-[11px] ${
                                selected ? 'text-white/75' : 'text-[#4B4B52]'
                              }`}
                            >
                              {p.category.toUpperCase()} ·{' '}
                              {p.voting_mode === 'equity' ? 'Bobot Saham %' : '1 Orang 1 Suara'}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              selected ? 'bg-white/20 text-white' : 'bg-white text-[#0B0B0D]'
                            }`}
                          >
                            {p.status}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </section>

              {activeProposal && (
                <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="rounded bg-[#F6F6F5] px-2 py-0.5 text-[10px] font-bold uppercase text-[#4B4B52]">
                        {activeProposal.category} · {activeProposal.voting_mode === 'equity' ? 'Bobot Saham' : 'Suara Anggota'}
                      </span>
                      <h3 className="mt-2 text-base font-bold text-[#0B0B0D]">
                        {activeProposal.title}
                      </h3>
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[#27272A]">
                        {activeProposal.summary || 'Tidak ada ringkasan tambahan.'}
                      </p>
                    </div>
                  </div>

                  {/* Voting Controls */}
                  {activeProposal.status === 'open' ? (
                    <div className="space-y-3 border-t border-[#0B0B0D]/10 pt-4">
                      <input
                        type="text"
                        value={voteNote}
                        onChange={(e) => setVoteNote(e.target.value)}
                        placeholder="Alasan / catatan singkat suara Anda (opsional)..."
                        className="min-h-[40px] w-full rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-xs focus:bg-white"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleCastVote('approve')}
                          className={`min-h-[42px] rounded-lg text-xs font-bold transition-colors ${
                            myVote?.choice === 'approve'
                              ? 'bg-[#0B0B0D] text-white'
                              : 'border border-[#0B0B0D]/20 bg-white text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white'
                          }`}
                        >
                          Setuju ({approveCount})
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleCastVote('reject')}
                          className={`min-h-[42px] rounded-lg text-xs font-bold transition-colors ${
                            myVote?.choice === 'reject'
                              ? 'bg-[#991B1B] text-white'
                              : 'border border-[#991B1B]/30 bg-white text-[#991B1B] hover:bg-[#991B1B] hover:text-white'
                          }`}
                        >
                          Tolak ({rejectCount})
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleCastVote('abstain')}
                          className={`min-h-[42px] rounded-lg text-xs font-bold transition-colors ${
                            myVote?.choice === 'abstain'
                              ? 'bg-[#4B4B52] text-white'
                              : 'border border-[#0B0B0D]/18 bg-[#F6F6F5] text-[#4B4B52] hover:bg-[#4B4B52] hover:text-white'
                          }`}
                        >
                          Abstain ({abstainCount})
                        </button>
                      </div>

                      {(activeProposal.created_by === profile?.id ||
                        (profile?.sharePct ?? 0) > 51 ||
                        profile?.appRole === 'holding_admin') && (
                        <div className="flex gap-2 border-t border-[#0B0B0D]/8 pt-3">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleFinalizeProposal('approved')}
                            className="min-h-[36px] flex-1 rounded-lg bg-[#0B0B0D] text-xs font-bold text-white"
                          >
                            Ketuk Palu: Setujui
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleFinalizeProposal('rejected')}
                            className="min-h-[36px] flex-1 rounded-lg border border-[#991B1B]/35 text-xs font-bold text-[#991B1B]"
                          >
                            Ketuk Palu: Tolak
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-lg bg-[#F6F6F5] p-3 text-xs font-bold text-[#0B0B0D]">
                      Voting ditutup dengan keputusan: {activeProposal.status.toUpperCase()}
                    </div>
                  )}
                </section>
              )}
            </div>

            {/* RIGHT: BOARDROOM DISCUSSION */}
            <section className="flex min-h-[460px] flex-col overflow-hidden rounded-xl border border-[#0B0B0D]/10 bg-white lg:col-span-5">
              <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#0B0B0D]/10 px-5">
                <h2 className="text-sm font-bold text-[#0B0B0D]">
                  Diskusi {activeProposal ? 'Usulan' : 'Umum Dewan'}
                </h2>
                <span className="text-[11px] font-semibold text-[#4B4B52]">
                  {messages.length} pesan
                </span>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {messages.length === 0 ? (
                  <p className="py-12 text-center text-xs text-[#4B4B52]">
                    Belum ada diskusi. Tulis pandangan atau pertimbangan Anda di bawah.
                  </p>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className="rounded-lg bg-[#F6F6F5] p-3 text-xs">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-bold text-[#0B0B0D]">
                          {m.employee_profiles?.name || 'Executive'}
                          {getPosTitle(m.employee_profiles?.job_positions) && (
                            <span className="ml-1.5 font-normal text-[#4B4B52]">
                              · {getPosTitle(m.employee_profiles?.job_positions)}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 text-[10px] text-[#4B4B52]">
                          {new Date(m.created_at).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-[#18181B]">{m.content}</p>
                    </div>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>
              <form onSubmit={handleSendMessage} className="flex shrink-0 gap-2 border-t border-[#0B0B0D]/10 p-3.5">
                <input
                  type="text"
                  value={msgInput}
                  onChange={(e) => setMsgInput(e.target.value)}
                  placeholder="Tulis pendapat di ruang dewan..."
                  className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={isBusy || !msgInput.trim()}
                  className="min-h-[42px] shrink-0 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white disabled:opacity-45"
                >
                  Kirim
                </button>
              </form>
            </section>
          </div>
        </>
      )}

      {/* MODAL USULKAN KEBIJAKAN */}
      {isCreateOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="new-prop-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="new-prop-title" className="text-lg font-bold">Usulkan Kebijakan Baru</h2>
              <button type="button" onClick={() => setIsCreateOpen(false)} aria-label="Tutup modal" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#F6F6F5]">
                <X size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleCreateProposal} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label htmlFor="prop-title" className="mb-1 block font-semibold text-[#27272A]">Judul Kebijakan</label>
                <input id="prop-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="mis. Persetujuan budget ekspansi Q2" className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm focus:bg-white" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="prop-cat" className="mb-1 block font-semibold text-[#27272A]">Kategori</label>
                  <select id="prop-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as BoardProposal['category'] })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm">
                    <option value="kebijakan">Kebijakan</option>
                    <option value="anggaran">Anggaran</option>
                    <option value="ekspansi">Ekspansi</option>
                    <option value="struktur">Struktur</option>
                    <option value="lainnya">Lainnya</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="prop-mode" className="mb-1 block font-semibold text-[#27272A]">Metode Suara</label>
                  <select id="prop-mode" value={form.voting_mode} onChange={(e) => setForm({ ...form, voting_mode: e.target.value as BoardProposal['voting_mode'] })} className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 text-sm">
                    <option value="headcount">1 Orang 1 Suara</option>
                    <option value="equity">Bobot Saham (%)</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="prop-sum" className="mb-1 block font-semibold text-[#27272A]">Ringkasan &amp; Pertimbangan</label>
                <textarea id="prop-sum" rows={3} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] p-3 text-sm focus:bg-white" />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setIsCreateOpen(false)} className="min-h-[42px] flex-1 rounded-lg border border-[#0B0B0D]/20 font-semibold">Batal</button>
                <button type="submit" disabled={isBusy} className="min-h-[42px] flex-1 rounded-lg bg-[#0B0B0D] font-bold text-white disabled:opacity-45">
                  {isBusy ? 'Menyimpan...' : 'Buka Voting'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
