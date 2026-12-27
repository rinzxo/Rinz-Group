import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CaretLeft, Paperclip, X } from '@phosphor-icons/react'
import { useMember } from '../../context/MemberContext'
import { useUI } from '../../context/UIContext'
import { TicketMediaGrid, TicketMediaItem } from '../../components/TicketMediaBlock'
import { TICKET_MEDIA_ACCEPT, uploadTicketMedia, validateTicketMediaFile } from '../../services/ticketMedia'
import {
  convertTicketToMission,
  fetchTicketById,
  fetchTicketMessages,
  fetchWorkExpenses,
  fetchWorkTimeLogs,
  logWorkExpense,
  logWorkTime,
  resolveTicketAndSync,
  sendTicketMessage,
  updateTicketStatus,
} from '../../services/psa'
import { formatIDR } from '../../services/finance'
import type { ExpenseCategory, Ticket, TicketMessage, WorkExpense, WorkTimeLog } from '../../types/psa'

export function TicketDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { profile, refreshProfile } = useMember()
  const { showAlert, showConfirm } = useUI()

  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [messages, setMessages] = useState<TicketMessage[]>([])
  const [timeLogs, setTimeLogs] = useState<WorkTimeLog[]>([])
  const [expenses, setExpenses] = useState<WorkExpense[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [msgText, setMsgText] = useState('')
  const [msgFile, setMsgFile] = useState<File | null>(null)
  const [isInternalNote, setIsInternalNote] = useState(false)
  const [hoursInput, setHoursInput] = useState('1')
  const [timeNotes, setTimeNotes] = useState('')
  const [timeBillable, setTimeBillable] = useState(true)
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('license')
  const [expDesc, setExpDesc] = useState('')
  const [expAmount, setExpAmount] = useState('')
  const [isBusy, setIsBusy] = useState(false)

  const canConvertToWork =
    profile?.appRole === 'holding_admin' ||
    profile?.appRole === 'unit_lead' ||
    profile?.appRole === 'marketing_sales'

  useEffect(() => {
    if (id) void loadAll(id)
  }, [id])

  const loadAll = async (ticketId: string) => {
    setIsLoading(true)
    try {
      const [t, msgs, logs, exps] = await Promise.all([
        fetchTicketById(ticketId),
        fetchTicketMessages(ticketId),
        fetchWorkTimeLogs({ ticketId }),
        fetchWorkExpenses({ ticketId }),
      ])
      setTicket(t)
      setMessages(msgs)
      setTimeLogs(logs)
      setExpenses(exps)
    } catch (err: any) {
      await showAlert('Gagal memuat detail tiket: ' + err.message, 'Error')
    } finally {
      setIsLoading(false)
    }
  }

  const handlePickMsgFile = async (file: File | null) => {
    if (!file) return
    const check = validateTicketMediaFile(file)
    if (!check.ok) {
      await showAlert(check.error, 'Batas Lampiran')
      return
    }
    setMsgFile(file)
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ticket || !profile || (!msgText.trim() && !msgFile)) return
    setIsBusy(true)
    try {
      let uploaded: { url: string; type: 'image' | 'video' } | null = null
      if (msgFile) {
        const res = await uploadTicketMedia(msgFile)
        uploaded = { url: res.url, type: res.type }
      }
      await sendTicketMessage({
        ticketId: ticket.id,
        senderId: profile.id,
        content: msgText.trim() || (uploaded?.type === 'video' ? '[Lampiran Video]' : '[Lampiran Gambar]'),
        isInternalNote,
        imageUrl: uploaded?.url || null,
        attachmentType: uploaded?.type || null,
      })
      setMsgText('')
      setMsgFile(null)
      await loadAll(ticket.id)
    } catch (err: any) {
      await showAlert('Gagal mengirim pesan: ' + err.message, 'Error')
    } finally {
      setIsBusy(false)
    }
  }

  const handleConvert = async () => {
    if (!ticket) return
    const ok = await showConfirm(
      'Konversi tiket ini menjadi Work / Mission di papan tim teknis?',
      'Eskalasi ke Work'
    )
    if (!ok) return
    setIsBusy(true)
    try {
      const missionId = await convertTicketToMission(ticket.id, 4)
      await refreshProfile()
      await showAlert(`Berhasil dibuat Work/Mission (${missionId}).`, 'Terkonversi')
      await loadAll(ticket.id)
    } catch (err: any) {
      await showAlert('Gagal konversi: ' + err.message, 'Error')
    } finally {
      setIsBusy(false)
    }
  }

  const handleResolve = async () => {
    if (!ticket) return
    const ok = await showConfirm(
      'Selesaikan tiket ini? Sistem akan otomatis memotong kuota kontrak dan membuat draf tagihan ERP jika ada item billable / Out-of-Scope.',
      'Selesaikan & Sinkronisasi ERP'
    )
    if (!ok) return
    setIsBusy(true)
    try {
      const res = await resolveTicketAndSync(ticket.id)
      const billedNote =
        res.billed_amount_idr && res.billed_amount_idr > 0
          ? ` Draf tagihan ERP otomatis diperbarui (${formatIDR(res.billed_amount_idr)}).`
          : ''
      await showAlert(`Tiket selesai dan kuota kontrak disinkronkan.${billedNote}`, 'Berhasil')
      await loadAll(ticket.id)
    } catch (err: any) {
      await showAlert('Gagal menyelesaikan tiket: ' + err.message, 'Error')
    } finally {
      setIsBusy(false)
    }
  }

  const handleLogTime = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ticket || !profile || Number(hoursInput) <= 0) return
    setIsBusy(true)
    try {
      await logWorkTime({
        employee_id: profile.id,
        ticket_id: ticket.id,
        mission_id: ticket.linked_mission_id,
        account_id: ticket.account_id,
        contract_id: ticket.contract_id,
        hours: Number(hoursInput),
        is_billable: timeBillable,
        hourly_cost_idr: profile.hourlyCostIdr || 100000,
        notes: timeNotes.trim() || `Pengerjaan ${ticket.ticket_number}`,
      })
      setTimeNotes('')
      await loadAll(ticket.id)
    } catch (err: any) {
      await showAlert('Gagal mencatat jam kerja: ' + err.message, 'Error')
    } finally {
      setIsBusy(false)
    }
  }

  const handleLogExpense = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ticket || !profile || !expDesc.trim() || Number(expAmount) <= 0) return
    setIsBusy(true)
    try {
      await logWorkExpense({
        employee_id: profile.id,
        ticket_id: ticket.id,
        mission_id: ticket.linked_mission_id,
        account_id: ticket.account_id,
        category: expCategory,
        description: expDesc.trim(),
        amount_idr: Number(expAmount),
        is_billable: true,
      })
      setExpDesc('')
      setExpAmount('')
      await loadAll(ticket.id)
    } catch (err: any) {
      await showAlert('Gagal mencatat biaya: ' + err.message, 'Error')
    } finally {
      setIsBusy(false)
    }
  }

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-[#4B4B52]">Memuat tiket...</div>
  }
  if (!ticket) {
    return <div className="rounded-xl bg-white p-8 text-sm">Tiket tidak ditemukan.</div>
  }

  const isClosed = ticket.status === 'resolved' || ticket.status === 'closed'
  const totalHours = timeLogs.reduce((s, l) => s + Number(l.hours || 0), 0)
  const totalExp = expenses.reduce((s, x) => s + Number(x.amount_idr || 0), 0)

  return (
    <div className="mx-auto max-w-[1400px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/tickets')}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#0B0B0D]/15 bg-white px-3.5 text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
        >
          <CaretLeft size={16} weight="bold" aria-hidden="true" />
          Kembali ke Antrean
        </button>

        <div className="flex flex-wrap gap-2">
          {ticket.linked_mission_id ? (
            <Link
              to={`/missions/${ticket.linked_mission_id}`}
              className="inline-flex min-h-[38px] items-center rounded-lg border border-[#0B0B0D]/20 bg-white px-3.5 text-xs font-bold text-[#0B0B0D] hover:bg-[#F6F6F5]"
            >
              Buka Work/Mission Terkait
            </Link>
          ) : (
            canConvertToWork &&
            !isClosed && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleConvert()}
                className="min-h-[38px] rounded-lg border border-[#0B0B0D]/20 bg-white px-3.5 text-xs font-bold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white"
              >
                Konversi ke Work / Mission
              </button>
            )
          )}

          {!isClosed && ticket.status === 'open' && (
            <button
              type="button"
              disabled={isBusy}
              onClick={async () => {
                await updateTicketStatus(ticket.id, 'in_progress', profile?.id || null)
                await loadAll(ticket.id)
              }}
              className="min-h-[38px] rounded-lg border border-[#0B0B0D]/20 bg-white px-3.5 text-xs font-bold text-[#0B0B0D] hover:bg-[#F6F6F5]"
            >
              Mulai Kerjakan
            </button>
          )}

          {!isClosed && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleResolve()}
              className="min-h-[38px] rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A]"
            >
              Selesaikan &amp; Sync ERP
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT: INFO + TIMESHEET & COSTING */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#4B4B52]">{ticket.ticket_number}</span>
              <span className="rounded bg-[#0B0B0D] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                {ticket.status.replace(/_/g, ' ')}
              </span>
              {ticket.is_billable_oos && (
                <span className="rounded bg-[#1E40AF] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                  Billable OOS
                </span>
              )}
            </div>
            <h1 className="mt-3 text-lg font-bold text-[#0B0B0D]">{ticket.title}</h1>
            <p className="mt-1 text-xs text-[#4B4B52]">
              Klien: <strong>{ticket.accounts?.name || '-'}</strong> · Layanan: {ticket.service_catalog?.name || 'Umum'}
            </p>
            <p className="mt-3 whitespace-pre-wrap rounded-lg bg-[#F6F6F5] p-3.5 text-xs leading-relaxed text-[#18181B]">
              {ticket.description || 'Tidak ada deskripsi tambahan.'}
            </p>
            <TicketMediaGrid attachments={ticket.attachments} />
          </section>

          {/* TIMESHEET LOGGING */}
          <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0B0B0D]">Timesheet Teknisi</h2>
              <span className="text-xs font-bold text-[#0B0B0D]">{totalHours.toFixed(1)} jam</span>
            </div>
            <form onSubmit={handleLogTime} className="mt-3 space-y-2.5 text-xs">
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  value={hoursInput}
                  onChange={(e) => setHoursInput(e.target.value)}
                  aria-label="Jumlah jam kerja"
                  className="min-h-[40px] w-24 rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-sm font-bold"
                />
                <input
                  type="text"
                  value={timeNotes}
                  onChange={(e) => setTimeNotes(e.target.value)}
                  placeholder="Catatan pengerjaan..."
                  className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 text-xs focus:bg-white"
                />
              </div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 font-semibold text-[#27272A]">
                  <input type="checkbox" checked={timeBillable} onChange={(e) => setTimeBillable(e.target.checked)} className="h-4 w-4 accent-[#0B0B0D]" />
                  Tagihkan ke ERP (Billable)
                </label>
                <button type="submit" disabled={isBusy} className="min-h-[36px] rounded-lg bg-[#0B0B0D] px-3.5 text-xs font-bold text-white">
                  Catat Jam
                </button>
              </div>
            </form>
            {timeLogs.length > 0 && (
              <div className="mt-4 divide-y divide-[#0B0B0D]/8 border-t border-[#0B0B0D]/8 pt-3 text-xs">
                {timeLogs.map((l) => (
                  <div key={l.id} className="flex justify-between py-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0B0B0D]">{l.employee_profiles?.name || 'Staff'} · {l.hours} jam</p>
                      <p className="truncate text-[11px] text-[#4B4B52]">{l.notes}</p>
                    </div>
                    <span className="shrink-0 text-[10px] font-bold uppercase text-[#4B4B52]">
                      {l.is_billable ? 'Billable' : 'Internal'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* WORK EXPENSES */}
          <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0B0B0D]">Biaya Lisensi / Aset</h2>
              <span className="text-xs font-bold text-[#0B0B0D]">{formatIDR(totalExp)}</span>
            </div>
            <form onSubmit={handleLogExpense} className="mt-3 space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <select value={expCategory} onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)} className="min-h-[40px] rounded-lg border border-[#0B0B0D]/18 bg-white px-2.5">
                  <option value="license">Lisensi</option>
                  <option value="cloud">Cloud / Server</option>
                  <option value="hardware">Hardware</option>
                  <option value="vendor">Vendor</option>
                  <option value="other">Lainnya</option>
                </select>
                <input type="number" min={1000} required value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="Nominal Rp" className="min-h-[40px] rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 focus:bg-white" />
              </div>
              <div className="flex gap-2">
                <input type="text" required value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="Keterangan biaya..." className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 focus:bg-white" />
                <button type="submit" disabled={isBusy} className="min-h-[40px] shrink-0 rounded-lg bg-[#0B0B0D] px-3.5 text-xs font-bold text-white">
                  Simpan
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* RIGHT: TICKET CONVERSATION */}
        <section className="flex min-h-[500px] flex-col overflow-hidden rounded-xl border border-[#0B0B0D]/10 bg-white lg:col-span-7">
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#0B0B0D]/10 px-5">
            <h2 className="text-sm font-bold text-[#0B0B0D]">Komunikasi Tiket</h2>
            <span className="text-[11px] font-semibold text-[#4B4B52]">{messages.length} pesan</span>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <p className="py-12 text-center text-xs text-[#4B4B52]">Belum ada balasan pada tiket ini.</p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg border p-3.5 text-xs ${
                    m.is_internal_note
                      ? 'border-[#1E40AF]/30 bg-[#EFF6FF]/60'
                      : 'border-[#0B0B0D]/10 bg-[#F6F6F5]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0B0B0D]">
                      {m.employee_profiles?.name || 'User'}
                      {m.is_internal_note && (
                        <span className="ml-2 rounded bg-[#1E40AF] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          Catatan Internal
                        </span>
                      )}
                    </span>
                    <span className="text-[10px] text-[#4B4B52]">
                      {new Date(m.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  {m.content && <p className="mt-1.5 whitespace-pre-wrap text-sm text-[#18181B]">{m.content}</p>}
                  {m.image_url && (
                    <div className="mt-2.5 max-w-sm">
                      <TicketMediaItem url={m.image_url} type={m.attachment_type} />
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSend} className="shrink-0 space-y-2 border-t border-[#0B0B0D]/10 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-[#27272A]">
                <input type="checkbox" checked={isInternalNote} onChange={(e) => setIsInternalNote(e.target.checked)} className="h-4 w-4 accent-[#1E40AF]" />
                Tandai sebagai Catatan Internal (tersembunyi dari Client Portal)
              </label>
              <span className="text-[10px] text-[#4B4B52]">Foto maks 5 MB · Video maks 15 MB</span>
            </div>
            {msgFile && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 py-1.5 text-xs">
                <span className="truncate font-medium text-[#0B0B0D]">
                  {msgFile.name} ({(msgFile.size / (1024 * 1024)).toFixed(1)} MB)
                </span>
                <button
                  type="button"
                  onClick={() => setMsgFile(null)}
                  aria-label="Hapus lampiran"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#4B4B52] hover:bg-white hover:text-[#0B0B0D]"
                >
                  <X size={13} weight="bold" aria-hidden="true" />
                </button>
              </div>
            )}
            <div className="flex gap-2">
              <label
                title="Lampirkan gambar (maks 5 MB) atau video (maks 15 MB)"
                className="flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#0B0B0D]/18 bg-white text-[#0B0B0D] transition-colors hover:bg-[#F6F6F5]"
              >
                <Paperclip size={18} weight="bold" aria-hidden="true" />
                <input
                  type="file"
                  accept={TICKET_MEDIA_ACCEPT}
                  disabled={isBusy}
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null
                    e.target.value = ''
                    void handlePickMsgFile(f)
                  }}
                  className="hidden"
                />
              </label>
              <input
                type="text"
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                placeholder={isInternalNote ? 'Tulis catatan internal tim...' : 'Tulis balasan ke klien...'}
                className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm focus:bg-white"
              />
              <button type="submit" disabled={isBusy || (!msgText.trim() && !msgFile)} className="min-h-[42px] shrink-0 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white disabled:opacity-45">
                {isBusy ? 'Mengirim...' : 'Kirim'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  )
}
