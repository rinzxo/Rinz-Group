import { useState, useEffect } from 'react'
import { useMember } from '../../context/MemberContext'
import { getSeniority } from '../../types/member'
import { Link } from 'react-router-dom'
import { supabase } from '../../services/supabase'
import { formatIDR } from '../../services/finance'
import { VerifiedBadge } from '../../components/VerifiedBadge'
import { DailyAttendanceCard } from '../../components/DailyAttendanceCard'
import { useUI } from '../../context/UIContext'

export function DashboardPage() {
  const { profile, briefs, refreshProfile } = useMember()
  const { showAlert } = useUI()

  const [withdrawals, setWithdrawals] = useState<any[]>([])
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false)
  const [withdrawAmount, setWithdrawAmount] = useState<number | ''>('')
  const [isWithdrawing, setIsWithdrawing] = useState(false)
  const [growthStats, setGrowthStats] = useState<{
    totalValuation: number
    monthInflow: number
    activeAssetsCount: number
  } | null>(null)

  useEffect(() => {
    if (profile) {
      void fetchWithdrawals()
      if ((profile.sharePct ?? 0) > 0) {
        void fetchBusinessGrowth()
      }
    }
  }, [profile])

  const fetchBusinessGrowth = async () => {
    const startOfMonth = new Date()
    startOfMonth.setDate(1)
    startOfMonth.setHours(0, 0, 0, 0)

    const [assetsRes, mutsRes] = await Promise.all([
      supabase.from('business_assets').select('valuation_idr, status').eq('status', 'active'),
      supabase
        .from('bank_mutations')
        .select('amount_idr')
        .eq('direction', 'IN')
        .gte('occurred_at', startOfMonth.toISOString()),
    ])

    const totalValuation = (assetsRes.data || []).reduce(
      (sum, a) => sum + Number(a.valuation_idr || 0),
      0
    )
    const monthInflow = (mutsRes.data || []).reduce(
      (sum, m) => sum + Number(m.amount_idr || 0),
      0
    )
    setGrowthStats({
      totalValuation,
      monthInflow,
      activeAssetsCount: (assetsRes.data || []).length,
    })
  }

  useEffect(() => {
    if (!isWithdrawModalOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsWithdrawModalOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isWithdrawModalOpen])

  const fetchWithdrawals = async () => {
    const { data } = await supabase
      .from('withdrawals')
      .select('*')
      .eq('employee_id', profile!.id)
      .order('created_at', { ascending: false })
      .limit(5)
    if (data) setWithdrawals(data)
  }

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile || typeof withdrawAmount !== 'number' || withdrawAmount <= 0) return

    if (withdrawAmount > profile.balanceIdr) {
      await showAlert('Saldo tidak mencukupi.', 'Penarikan Gagal')
      return
    }

    setIsWithdrawing(true)
    try {
      const { error } = await supabase.rpc('request_withdrawal', { p_amount: withdrawAmount })
      if (error) throw error

      await showAlert('Permintaan penarikan berhasil diajukan.', 'Berhasil')
      setIsWithdrawModalOpen(false)
      setWithdrawAmount('')
      await refreshProfile()
      await fetchWithdrawals()
    } catch (err: any) {
      await showAlert('Penarikan gagal: ' + err.message, 'Error')
    } finally {
      setIsWithdrawing(false)
    }
  }

  if (!profile) return null

  const activeBriefs = briefs.filter((b) => b.status === 'in_progress')
  const availableBriefs = briefs.filter((b) => b.status === 'available')
  const pendingBriefs = briefs.filter((b) => b.status === 'pending_review')
  const completedBriefs = briefs.filter((b) => b.status === 'completed')
  const totalBriefs = briefs.length || 1
  const seniority = getSeniority(profile.currentExp)

  let targetExp = 2000
  let prevExp = 0
  if (seniority === 'Junior') {
    targetExp = 2000
    prevExp = 0
  } else if (seniority === 'Senior') {
    targetExp = 8000
    prevExp = 2000
  } else {
    targetExp = 8000
    prevExp = 8000
  }

  const expProgress =
    seniority === 'Expert'
      ? 100
      : Math.min(100, Math.max(0, ((profile.currentExp - prevExp) / (targetExp - prevExp)) * 100))

  const completionPct = briefs.length > 0 ? Math.round((completedBriefs.length / totalBriefs) * 100) : 0

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      {/* CRM ASYMMETRIC TWO-COLUMN WORKSPACE */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* LEFT COLUMN (7/12): GREETING + PULSE + SPLIT CARDS */}
        <div className="space-y-5 xl:col-span-7">
          {/* Greeting + Headline Stat */}
          <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold text-[#4B4B52]">
                Selamat datang kembali, {profile.name.split(' ')[0]}
              </p>
              <h1 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
                <span className="tabular-nums">{expProgress.toFixed(0)}%</span>
                <span className="font-semibold text-[#4B4B52]">
                  {seniority === 'Expert'
                    ? 'senioritas Expert tercapai'
                    : `progres menuju ${seniority === 'Junior' ? 'Senior' : 'Expert'}`}
                </span>
                {profile.is_approved && <VerifiedBadge className="h-6 w-6" />}
              </h1>
              <p className="mt-1 text-xs text-[#4B4B52]">
                {profile.position ? `${seniority} ${profile.position.title}` : 'Posisi belum ditetapkan'} ·{' '}
                {profile.position?.category || 'Umum'}
                {(profile.sharePct ?? 0) > 0 && (
                  <span className="ml-2 rounded bg-[#0B0B0D] px-2 py-0.5 text-[10px] font-bold text-white">
                    Pemegang Saham {profile.sharePct}%
                  </span>
                )}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Link
                to="/chat"
                className="inline-flex min-h-[40px] items-center rounded-lg border border-[#0B0B0D]/18 bg-white px-3.5 text-xs font-semibold text-[#0B0B0D] transition-colors hover:bg-[#ECECEA]"
              >
                Buka Diskusi
              </Link>
              <Link
                to="/missions"
                className="inline-flex min-h-[40px] items-center rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold !text-white transition-colors hover:bg-[#27272A]"
              >
                Lihat Missions
              </Link>
            </div>
          </header>

          {/* DAILY FLEXIBLE ATTENDANCE & PROGRESS */}
          <DailyAttendanceCard />

          {/* CRM PULSE PANEL */}
          <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#0B0B0D]">Ringkasan Kerja</h2>
              <span className="rounded bg-[#F6F6F5] px-2 py-0.5 text-[11px] font-semibold text-[#4B4B52]">
                Real-time
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-5 sm:grid-cols-4">
              <div>
                <p className="text-2xl font-bold tracking-tight text-[#0B0B0D]">
                  {activeBriefs.length}
                  <span className="text-sm font-medium text-[#4B4B52]">/{briefs.length}</span>
                </p>
                <p className="mt-0.5 text-xs text-[#4B4B52]">Misi aktif</p>
              </div>
              <div>
                <p className="text-2xl font-bold tracking-tight text-[#0B0B0D]">
                  {availableBriefs.length}
                  <span className="text-sm font-medium text-[#4B4B52]">/{briefs.length}</span>
                </p>
                <p className="mt-0.5 text-xs text-[#4B4B52]">Siap diambil</p>
              </div>
              <div>
                <p className="text-2xl font-bold tracking-tight text-[#0B0B0D]">
                  {pendingBriefs.length}
                  <span className="text-sm font-medium text-[#4B4B52]">/{briefs.length}</span>
                </p>
                <p className="mt-0.5 text-xs text-[#4B4B52]">Menunggu review</p>
              </div>
              <div>
                <p className="text-2xl font-bold tracking-tight text-[#0B0B0D]">
                  {completedBriefs.length}
                  <span className="text-sm font-medium text-[#4B4B52]">/{briefs.length}</span>
                </p>
                <p className="mt-0.5 text-xs text-[#4B4B52]">Selesai</p>
              </div>
            </div>

            {/* Seniority Track Bar */}
            <div className="mt-7 space-y-2 border-t border-[#0B0B0D]/8 pt-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0B0B0D]">Progres Senioritas (EXP)</span>
                <span className="font-bold text-[#0B0B0D]">
                  {profile.currentExp.toLocaleString('id-ID')} EXP
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded bg-[#F6F6F5]">
                <div
                  className="h-full rounded bg-[#0B0B0D] transition-all duration-500"
                  style={{ width: `${expProgress}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-[#4B4B52]">
                <span>{prevExp.toLocaleString('id-ID')} EXP</span>
                <span>
                  {seniority !== 'Expert'
                    ? `Kurang ${(targetExp - profile.currentExp).toLocaleString('id-ID')} EXP`
                    : 'Batas Expert tercapai'}
                </span>
                <span>{targetExp.toLocaleString('id-ID')} EXP</span>
              </div>
            </div>
          </section>

          {/* SHAREHOLDER BUSINESS GROWTH CARD */}
          {(profile.sharePct ?? 0) > 0 && (
            <section className="rounded-xl border border-[#0B0B0D]/15 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#0B0B0D]">
                    Kepemilikan Saham &amp; Pertumbuhan Bisnis
                  </h2>
                  <p className="text-xs text-[#4B4B52]">
                    Porsi Anda: <strong>{profile.sharePct}%</strong>
                    {(profile.sharePct ?? 0) > 51 ? ' · Pemegang Saham Mayoritas (Hak Billing Aktif)' : ''}
                  </p>
                </div>
                <Link
                  to="/finance"
                  className="inline-flex min-h-[36px] items-center rounded-lg bg-[#0B0B0D] px-3.5 text-xs font-bold !text-white hover:bg-[#27272A]"
                >
                  Pantau Pertumbuhan
                </Link>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[#0B0B0D]/8 pt-4 sm:grid-cols-3">
                <div>
                  <p className="text-[11px] font-semibold text-[#4B4B52]">Valuasi Aset Grup</p>
                  <p className="mt-1 text-lg font-bold text-[#0B0B0D]">
                    {growthStats ? formatIDR(growthStats.totalValuation, true) : '...'}
                  </p>
                  <p className="text-[11px] text-[#4B4B52]">
                    {growthStats ? `${growthStats.activeAssetsCount} aset aktif` : ''}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#4B4B52]">Estimasi Nilai Porsi Anda</p>
                  <p className="mt-1 text-lg font-bold text-[#0B0B0D]">
                    {growthStats
                      ? formatIDR(
                          Math.round((growthStats.totalValuation * (profile.sharePct ?? 0)) / 100),
                          true
                        )
                      : '...'}
                  </p>
                  <p className="text-[11px] text-[#4B4B52]">
                    {profile.shareUnits ? `${profile.shareUnits.toLocaleString('id-ID')} unit` : `${profile.sharePct}%`}
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-[11px] font-semibold text-[#4B4B52]">Kas Masuk Bulan Ini</p>
                  <p className="mt-1 text-lg font-bold text-[#0B0B0D]">
                    {growthStats ? formatIDR(growthStats.monthInflow, true) : '...'}
                  </p>
                  <p className="text-[11px] text-[#4B4B52]">Dari mutasi bank</p>
                </div>
              </div>
            </section>
          )}

          {/* BOTTOM SPLIT ROW (2 CARDS) */}
          <div className="grid gap-5 md:grid-cols-2">
            {/* Completion Rate Card */}
            <section className="flex flex-col justify-between rounded-xl border border-[#0B0B0D]/10 bg-white p-6">
              <div>
                <h2 className="text-sm font-bold text-[#0B0B0D]">Rasio Penyelesaian</h2>
                <p className="mt-3 text-4xl font-bold tracking-tight text-[#0B0B0D]">
                  {completionPct}%
                </p>
                <p className="mt-1 text-xs text-[#4B4B52]">
                  {completedBriefs.length} dari {briefs.length} misi yang ditugaskan telah selesai.
                </p>
              </div>
              <div className="mt-6 grid grid-cols-3 gap-2 border-t border-[#0B0B0D]/8 pt-4 text-xs">
                <div>
                  <span className="block font-bold text-[#0B0B0D]">{availableBriefs.length}</span>
                  <span className="text-[#4B4B52]">Tersedia</span>
                </div>
                <div>
                  <span className="block font-bold text-[#0B0B0D]">{activeBriefs.length}</span>
                  <span className="text-[#4B4B52]">Berjalan</span>
                </div>
                <div>
                  <span className="block font-bold text-[#0B0B0D]">{pendingBriefs.length}</span>
                  <span className="text-[#4B4B52]">Review</span>
                </div>
              </div>
            </section>

            {/* Quick Panduan Jabatan Card */}
            <section className="flex flex-col justify-between rounded-xl border border-[#0B0B0D]/10 bg-white p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#0B0B0D]">Panduan &amp; Arah Koordinasi</h2>
                  <Link to="/guides" className="text-xs font-semibold text-[#0B0B0D] underline underline-offset-2">
                    Buka
                  </Link>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[#4B4B52]">
                  Lihat tugas utama, batas wewenang, jalur koordinasi antar divisi, dan unduh PDF handbook jabatan Anda.
                </p>
              </div>
              <Link
                to="/guides"
                className="mt-6 inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-4 text-xs font-bold text-[#0B0B0D] transition-colors hover:bg-[#0B0B0D] hover:!text-white"
              >
                Buka Handbook &amp; PDF
              </Link>
            </section>
          </div>
        </div>

        {/* RIGHT COLUMN (5/12): SALDO + ONGOING MISSIONS WITH STEP TRACK */}
        <div className="space-y-5 xl:col-span-5">
          {/* Saldo Card */}
          <section className="on-dark flex flex-col justify-between rounded-xl bg-[#0B0B0D] p-6 text-white">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-white/70">Saldo Tersedia</h2>
                <Link to="/finance" className="text-[11px] font-semibold text-white/80 underline underline-offset-2 hover:text-white">
                  Laporan Keuangan
                </Link>
              </div>
              <p className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Rp {profile.balanceIdr.toLocaleString('id-ID')}
              </p>
              <p className="mt-1 text-xs text-white/65">
                Saldo insentif &amp; bonus langsung (IDR)
              </p>

              {withdrawals.length > 0 && (
                <div className="mt-5 space-y-2 border-t border-white/15 pt-4">
                  <p className="text-[11px] font-semibold text-white/65">Riwayat Penarikan Terbaru</p>
                  {withdrawals.slice(0, 3).map((w) => (
                    <div key={w.id} className="flex items-center justify-between text-xs">
                      <span className="text-white/75">
                        {new Date(w.created_at).toLocaleDateString('id-ID')}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">
                          Rp {Number(w.amount_rvc || 0).toLocaleString('id-ID')}
                        </span>
                        <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                          {w.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={async () => {
                if (!profile.paymentChannelId) {
                  await showAlert(
                    'Lengkapi informasi rekening pembayaran di halaman My Profile sebelum menarik dana.',
                    'Rekening Belum Diisi'
                  )
                  return
                }
                setIsWithdrawModalOpen(true)
              }}
              className="mt-6 min-h-[42px] w-full rounded-lg bg-white px-4 text-xs font-bold text-[#0B0B0D] transition-colors hover:bg-[#ECECEA]"
            >
              Ajukan Penarikan
            </button>
          </section>

          {/* Ongoing Missions List with CRM Step Dots */}
          <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0B0B0D]">Misi Berjalan</h2>
              <Link to="/missions" className="text-xs font-semibold text-[#0B0B0D] underline underline-offset-2">
                Semua ({briefs.length})
              </Link>
            </div>

            {briefs.length > 0 ? (
              <div className="divide-y divide-[#0B0B0D]/8">
                {briefs.slice(0, 5).map((brief) => {
                  const step =
                    brief.status === 'completed'
                      ? 3
                      : brief.status === 'pending_review'
                        ? 2
                        : brief.status === 'in_progress'
                          ? 1
                          : 0
                  const statusText =
                    brief.status === 'completed'
                      ? 'Selesai'
                      : brief.status === 'pending_review'
                        ? 'Review'
                        : brief.status === 'in_progress'
                          ? 'Aktif'
                          : 'Tersedia'

                  return (
                    <Link
                      key={brief.id}
                      to={`/missions/${brief.id}`}
                      className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0 transition-colors hover:opacity-75"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#0B0B0D]">{brief.title}</p>
                        <p className="text-[11px] text-[#4B4B52]">
                          Tenggat: {brief.deadline_date || brief.deadline || '-'} · +{brief.rewardExp} EXP
                        </p>
                      </div>

                      {/* CRM Inline 3-dot progress stepper */}
                      <div className="hidden items-center gap-1 sm:flex" aria-hidden="true">
                        {[1, 2, 3].map((dot) => (
                          <span
                            key={dot}
                            className={`flex items-center ${dot < 3 ? 'gap-1' : ''}`}
                          >
                            <span
                              className={`h-2 w-2 rounded-full ${
                                step >= dot ? 'bg-[#0B0B0D]' : 'bg-[#0B0B0D]/15'
                              }`}
                            />
                            {dot < 3 && (
                              <span
                                className={`h-0.5 w-3 ${
                                  step > dot ? 'bg-[#0B0B0D]' : 'bg-[#0B0B0D]/12'
                                }`}
                              />
                            )}
                          </span>
                        ))}
                      </div>

                      <span className="shrink-0 rounded bg-[#F6F6F5] px-2 py-0.5 text-[11px] font-semibold text-[#0B0B0D]">
                        {statusText}
                      </span>
                    </Link>
                  )
                })}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-[#0B0B0D]/20 bg-[#F6F6F5]/70 py-8 text-center">
                <p className="text-xs font-semibold text-[#4B4B52]">Belum ada misi yang ditugaskan.</p>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* WITHDRAW MODAL */}
      {isWithdrawModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="withdraw-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl">
            <h2 id="withdraw-title" className="text-lg font-bold text-[#0B0B0D]">
              Ajukan Penarikan
            </h2>
            <p className="mt-1 text-xs text-[#4B4B52]">
              Masukkan nominal Rupiah yang ingin ditarik ke rekening Anda.
            </p>

            <div className="mt-4 rounded-lg bg-[#F6F6F5] p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#4B4B52]">Saldo tersedia</span>
                <span className="font-bold text-[#0B0B0D]">
                  Rp {profile.balanceIdr.toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            <form onSubmit={handleWithdraw} className="mt-5 space-y-4">
              <div>
                <label htmlFor="withdraw-amount" className="mb-1.5 block text-xs font-semibold text-[#27272A]">
                  Nominal Penarikan (Rp)
                </label>
                <input
                  id="withdraw-amount"
                  type="number"
                  min="10000"
                  max={profile.balanceIdr}
                  required
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value ? Number(e.target.value) : '')}
                  className="min-h-[44px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 py-2 text-base font-bold text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                  placeholder="50000"
                />
                {typeof withdrawAmount === 'number' && withdrawAmount > 0 && (
                  <p className="mt-1.5 text-right text-xs font-semibold text-[#0B0B0D]">
                    Total penarikan: Rp {withdrawAmount.toLocaleString('id-ID')}
                  </p>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsWithdrawModalOpen(false)}
                  className="min-h-[44px] flex-1 rounded-lg border border-[#0B0B0D]/20 bg-white text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    isWithdrawing ||
                    !withdrawAmount ||
                    withdrawAmount <= 0 ||
                    withdrawAmount > profile.balanceIdr
                  }
                  className="min-h-[44px] flex-1 rounded-lg bg-[#0B0B0D] text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
                >
                  {isWithdrawing ? 'Memproses...' : 'Konfirmasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
