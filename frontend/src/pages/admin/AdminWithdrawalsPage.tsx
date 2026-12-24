import { useState, useEffect } from 'react'
import { X, Plus, UploadSimple, ArrowSquareOut } from '@phosphor-icons/react'
import { supabase } from '../../services/supabase'
import { useUI } from '../../context/UIContext'
import { uploadToCloudinary } from '../../services/cloudinary'
import { sendPushNotification } from '../../services/notify'

export function AdminWithdrawalsPage() {
  const { showAlert, showConfirm } = useUI()
  const [activeTab, setActiveTab] = useState<'requests' | 'channels'>('requests')

  const [channels, setChannels] = useState<any[]>([])
  const [newChannelName, setNewChannelName] = useState('')
  const [isAddingChannel, setIsAddingChannel] = useState(false)

  const [withdrawals, setWithdrawals] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const [selectedWithdrawal, setSelectedWithdrawal] = useState<any>(null)
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)

  useEffect(() => {
    void fetchChannels()
    void fetchWithdrawals()
  }, [])

  useEffect(() => {
    if (!selectedWithdrawal) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedWithdrawal(null)
        setProofFile(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedWithdrawal])

  const fetchChannels = async () => {
    const { data } = await supabase.from('payment_channels').select('*').order('created_at')
    if (data) setChannels(data)
  }

  const fetchWithdrawals = async () => {
    setIsLoading(true)
    const { data } = await supabase
      .from('withdrawals')
      .select('*, employee_profiles(name, payment_account, payment_channels(name))')
      .order('created_at', { ascending: false })
    if (data) setWithdrawals(data)
    setIsLoading(false)
  }

  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newChannelName.trim()) return
    setIsAddingChannel(true)
    try {
      const { error } = await supabase.from('payment_channels').insert([{ name: newChannelName.trim() }])
      if (error) throw error
      await showAlert('Kanal pembayaran berhasil ditambahkan.', 'Berhasil')
      setNewChannelName('')
      await fetchChannels()
    } catch (err: any) {
      await showAlert('Gagal menambahkan kanal: ' + err.message, 'Error')
    } finally {
      setIsAddingChannel(false)
    }
  }

  const handleToggleChannel = async (id: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from('payment_channels')
      .update({ is_active: !currentStatus })
      .eq('id', id)
    if (error) await showAlert('Gagal mengubah status: ' + error.message, 'Error')
    else await fetchChannels()
  }

  const handleProcess = async (id: string, action: 'approve' | 'reject') => {
    if (action === 'reject') {
      const ok = await showConfirm(
        'Tolak permintaan penarikan ini? Saldo Rupiah akan dikembalikan ke akun karyawan.',
        'Tolak Penarikan'
      )
      if (!ok) return
      setIsProcessing(true)
      try {
        const { error } = await supabase.rpc('process_withdrawal', {
          p_withdrawal_id: id,
          p_action: 'reject',
        })
        if (error) throw error
        await showAlert('Penarikan ditolak dan saldo dikembalikan.', 'Berhasil')
        await fetchWithdrawals()
      } catch (err: any) {
        await showAlert('Gagal menolak penarikan: ' + err.message, 'Error')
      } finally {
        setIsProcessing(false)
      }
    } else {
      const w = withdrawals.find((item) => item.id === id)
      setSelectedWithdrawal(w)
    }
  }

  const submitApproval = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedWithdrawal || !proofFile) return
    setIsProcessing(true)
    try {
      const proofUrl = await uploadToCloudinary(proofFile)
      const { error } = await supabase.rpc('process_withdrawal', {
        p_withdrawal_id: selectedWithdrawal.id,
        p_action: 'approve',
        p_proof_url: proofUrl,
      })
      if (error) throw error

      await showAlert('Penarikan berhasil disetujui.', 'Berhasil')

      sendPushNotification(
        [selectedWithdrawal.employee_id],
        'Withdraw Disetujui',
        `Penarikan sebesar Rp ${Number(selectedWithdrawal.amount_rvc || 0).toLocaleString('id-ID')} Anda telah berhasil diproses. Cek rekening Anda.`,
        '/'
      )

      setSelectedWithdrawal(null)
      setProofFile(null)
      await fetchWithdrawals()
    } catch (err: any) {
      await showAlert('Gagal menyetujui penarikan: ' + err.message, 'Error')
    } finally {
      setIsProcessing(false)
    }
  }

  const pendingCount = withdrawals.filter((w) => w.status === 'pending').length
  const totalApprovedIdr = withdrawals
    .filter((w) => w.status === 'approved')
    .reduce((sum, w) => sum + Number(w.amount_rvc || 0), 0)

  const statusBadge = (status: string) => {
    if (status === 'pending') return 'bg-[#EFF6FF] text-[#1E40AF] border border-[#1E40AF]/15'
    if (status === 'approved') return 'bg-[#ECFDF5] text-[#065F46] border border-[#065F46]/15'
    return 'bg-[#FEF2F2] text-[#991B1B] border border-[#991B1B]/15'
  }

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 pb-16">
      {/* HEADER + INLINE STATS */}
      <header className="flex flex-col justify-between gap-5 border-b border-[#0B0B0D]/10 pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold text-[#4B4B52]">Panel Kontrol Keuangan</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
            Penarikan Dana (Withdrawals)
          </h1>
          <p className="mt-1 text-xs text-[#4B4B52]">
            Kelola pencairan saldo Rupiah karyawan dan daftar bank/e-wallet yang didukung.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <div>
            <p className="text-2xl font-bold tabular-nums text-[#0B0B0D]">{pendingCount}</p>
            <p className="text-xs text-[#4B4B52]">Menunggu proses</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-2xl font-bold tabular-nums text-[#0B0B0D]">
              Rp {totalApprovedIdr.toLocaleString('id-ID')}
            </p>
            <p className="text-xs text-[#4B4B52]">Total dicairkan</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-2xl font-bold tabular-nums text-[#0B0B0D]">
              {channels.filter((c) => c.is_active).length}
            </p>
            <p className="text-xs text-[#4B4B52]">Kanal aktif</p>
          </div>
        </div>
      </header>

      {/* TABS */}
      <div role="tablist" className="inline-flex rounded-lg border border-[#0B0B0D]/12 bg-white p-1">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'requests'}
          onClick={() => setActiveTab('requests')}
          className={`min-h-[38px] rounded-md px-4 text-xs font-semibold transition-colors ${
            activeTab === 'requests'
              ? 'bg-[#0B0B0D] text-white'
              : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
          }`}
        >
          Permintaan Penarikan ({withdrawals.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'channels'}
          onClick={() => setActiveTab('channels')}
          className={`min-h-[38px] rounded-md px-4 text-xs font-semibold transition-colors ${
            activeTab === 'channels'
              ? 'bg-[#0B0B0D] text-white'
              : 'text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]'
          }`}
        >
          Kanal Pembayaran ({channels.length})
        </button>
      </div>

      {activeTab === 'requests' && (
        <section className="overflow-hidden rounded-xl border border-[#0B0B0D]/10 bg-white">
          {isLoading ? (
            <div className="py-12 text-center text-sm text-[#4B4B52]">Memuat data penarikan...</div>
          ) : withdrawals.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#4B4B52]">
              Belum ada permintaan penarikan.
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="divide-y divide-[#0B0B0D]/8 md:hidden">
                {withdrawals.map((w) => (
                  <div key={w.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#0B0B0D]">
                          {w.employee_profiles?.name || '-'}
                        </p>
                        <p className="text-[11px] text-[#4B4B52]">
                          {new Date(w.created_at).toLocaleDateString('id-ID')}
                        </p>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${statusBadge(
                          w.status
                        )}`}
                      >
                        {w.status}
                      </span>
                    </div>

                    <div className="rounded-lg border border-[#0B0B0D]/8 bg-[#F6F6F5] p-3">
                      <p className="text-base font-extrabold tabular-nums text-[#0B0B0D]">
                        Rp {Number(w.amount_rvc || 0).toLocaleString('id-ID')}
                      </p>
                      <p className="mt-0.5 text-xs text-[#4B4B52]">
                        {w.employee_profiles?.payment_channels?.name || 'Kanal tidak diketahui'} ·{' '}
                        <span className="font-mono">
                          {w.employee_profiles?.payment_account || '-'}
                        </span>
                      </p>
                    </div>

                    {(w.status === 'pending' || (w.status === 'approved' && w.proof_url)) && (
                      <div className="flex gap-2">
                        {w.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => void handleProcess(w.id, 'reject')}
                              className="min-h-[38px] flex-1 rounded-lg border border-[#991B1B]/25 bg-white text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2]"
                            >
                              Tolak
                            </button>
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => void handleProcess(w.id, 'approve')}
                              className="min-h-[38px] flex-1 rounded-lg bg-[#0B0B0D] text-xs font-bold text-white hover:bg-[#27272A]"
                            >
                              Setujui
                            </button>
                          </>
                        )}
                        {w.status === 'approved' && w.proof_url && (
                          <a
                            href={w.proof_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] text-xs font-semibold text-[#0B0B0D]"
                          >
                            Lihat Bukti Transfer
                            <ArrowSquareOut size={14} weight="bold" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#0B0B0D]/10 bg-[#F6F6F5]/60 text-[11px] font-semibold uppercase tracking-wide text-[#4B4B52]">
                    <tr>
                      <th className="px-5 py-3">Tanggal</th>
                      <th className="px-4 py-3">Karyawan</th>
                      <th className="px-4 py-3">Nominal &amp; Rekening</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0B0B0D]/8">
                    {withdrawals.map((w) => (
                      <tr key={w.id} className="transition-colors hover:bg-[#F6F6F5]/50">
                        <td className="px-5 py-4 text-xs text-[#4B4B52] whitespace-nowrap">
                          {new Date(w.created_at).toLocaleDateString('id-ID')}
                        </td>
                        <td className="px-4 py-4 font-bold text-[#0B0B0D]">
                          {w.employee_profiles?.name || '-'}
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-base font-extrabold tabular-nums text-[#0B0B0D]">
                            Rp {Number(w.amount_rvc || 0).toLocaleString('id-ID')}
                          </p>
                          <p className="text-xs text-[#4B4B52]">
                            {w.employee_profiles?.payment_channels?.name || 'Kanal tidak diketahui'} ·{' '}
                            <span className="font-mono">
                              {w.employee_profiles?.payment_account || '-'}
                            </span>
                          </p>
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${statusBadge(
                              w.status
                            )}`}
                          >
                            {w.status}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          {w.status === 'pending' && (
                            <div className="inline-flex gap-2">
                              <button
                                type="button"
                                disabled={isProcessing}
                                onClick={() => void handleProcess(w.id, 'approve')}
                                className="min-h-[36px] rounded-lg bg-[#0B0B0D] px-3.5 text-xs font-bold text-white hover:bg-[#27272A]"
                              >
                                Setujui
                              </button>
                              <button
                                type="button"
                                disabled={isProcessing}
                                onClick={() => void handleProcess(w.id, 'reject')}
                                className="min-h-[36px] rounded-lg border border-[#991B1B]/25 bg-white px-3.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2]"
                              >
                                Tolak
                              </button>
                            </div>
                          )}
                          {w.status === 'approved' && w.proof_url && (
                            <a
                              href={w.proof_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#0B0B0D]/15 bg-white px-3 text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                            >
                              Bukti
                              <ArrowSquareOut size={13} weight="bold" aria-hidden="true" />
                            </a>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}

      {activeTab === 'channels' && (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-6">
            <h2 className="mb-4 text-sm font-bold text-[#0B0B0D]">Daftar Bank &amp; E-Wallet</h2>
            <div className="divide-y divide-[#0B0B0D]/8">
              {channels.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                  <span className="text-sm font-semibold text-[#0B0B0D]">{c.name}</span>
                  <button
                    type="button"
                    onClick={() => void handleToggleChannel(c.id, c.is_active)}
                    className={`min-h-[32px] rounded-md px-3 text-xs font-semibold transition-colors ${
                      c.is_active
                        ? 'bg-[#ECFDF5] text-[#065F46] hover:bg-[#FEF2F2] hover:text-[#991B1B]'
                        : 'bg-[#F6F6F5] text-[#4B4B52] hover:bg-[#ECFDF5] hover:text-[#065F46]'
                    }`}
                  >
                    {c.is_active ? 'Aktif' : 'Nonaktif'}
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="h-fit rounded-xl border border-[#0B0B0D]/10 bg-white p-6">
            <h2 className="mb-4 text-sm font-bold text-[#0B0B0D]">Tambah Kanal Baru</h2>
            <form onSubmit={handleAddChannel} className="space-y-4">
              <div>
                <label htmlFor="new-channel-name" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                  Nama Bank / E-Wallet (contoh: BCA, Bank Jago, GoPay)
                </label>
                <input
                  id="new-channel-name"
                  type="text"
                  required
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                  placeholder="Nama Bank / Wallet"
                />
              </div>
              <button
                type="submit"
                disabled={isAddingChannel || !newChannelName.trim()}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B0B0D] text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
              >
                <Plus size={14} weight="bold" aria-hidden="true" />
                {isAddingChannel ? 'Menambahkan...' : 'Tambah Kanal'}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* APPROVAL MODAL */}
      {selectedWithdrawal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="approve-wd-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl">
            <div className="flex items-center justify-between border-b border-[#0B0B0D]/10 pb-3.5">
              <h2 id="approve-wd-title" className="text-base font-bold text-[#0B0B0D]">
                Setujui Penarikan
              </h2>
              <button
                type="button"
                onClick={() => {
                  setSelectedWithdrawal(null)
                  setProofFile(null)
                }}
                aria-label="Tutup modal"
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#0B0B0D]/15 text-[#0B0B0D] hover:bg-[#F6F6F5]"
              >
                <X size={16} weight="bold" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-3 text-xs text-[#4B4B52]">
              Unggah bukti transfer untuk menyelesaikan pencairan dana karyawan.
            </p>

            <div className="mt-4 rounded-lg border border-[#0B0B0D]/10 bg-[#F6F6F5] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4B4B52]">
                Transfer ke
              </p>
              <p className="mt-1 text-sm font-bold text-[#0B0B0D]">
                {selectedWithdrawal.employee_profiles?.name}
              </p>
              <p className="my-1.5 text-xl font-extrabold tabular-nums text-[#0B0B0D]">
                Rp {Number(selectedWithdrawal.amount_rvc || 0).toLocaleString('id-ID')}
              </p>
              <p className="text-xs text-[#4B4B52]">
                {selectedWithdrawal.employee_profiles?.payment_channels?.name} ·{' '}
                <span className="font-mono font-semibold text-[#0B0B0D]">
                  {selectedWithdrawal.employee_profiles?.payment_account}
                </span>
              </p>
            </div>

            <form onSubmit={submitApproval} className="mt-5 space-y-5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                  Bukti Transfer (Gambar)
                </label>
                <label className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#0B0B0D]/25 bg-[#F6F6F5] p-6 text-center transition-colors hover:border-[#0B0B0D]">
                  <UploadSimple size={22} weight="bold" className="text-[#4B4B52]" aria-hidden="true" />
                  <span className="text-xs font-semibold text-[#0B0B0D]">
                    {proofFile ? proofFile.name : 'Klik untuk pilih bukti transfer'}
                  </span>
                  <span className="text-[11px] text-[#4B4B52]">Format JPEG atau PNG</span>
                  <input
                    type="file"
                    accept="image/*"
                    required
                    className="hidden"
                    onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedWithdrawal(null)
                    setProofFile(null)
                  }}
                  className="min-h-[42px] flex-1 rounded-lg border border-[#0B0B0D]/18 bg-white text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isProcessing || !proofFile}
                  className="min-h-[42px] flex-1 rounded-lg bg-[#0B0B0D] text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
                >
                  {isProcessing ? 'Mengunggah...' : 'Konfirmasi Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
