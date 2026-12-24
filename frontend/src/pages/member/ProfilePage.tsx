import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useMember } from '../../context/MemberContext'
import { getSeniority } from '../../types/member'
import { uploadToCloudinary } from '../../services/cloudinary'
import { supabase } from '../../services/supabase'
import { VerifiedBadge } from '../../components/VerifiedBadge'
import { useUI } from '../../context/UIContext'

export function ProfilePage() {
  const { profile, refreshProfile } = useMember()
  const { showAlert } = useUI()
  const position = profile?.position

  const [paymentChannels, setPaymentChannels] = useState<{ id: string; name: string }[]>([])
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const [phone, setPhone] = useState('')
  const [paymentId, setPaymentId] = useState('')
  const [paymentAccount, setPaymentAccount] = useState('')
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [identityFile, setIdentityFile] = useState<File | null>(null)
  const [avatarError, setAvatarError] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false)
  const [payslips, setPayslips] = useState<any[]>([])

  useEffect(() => {
    supabase
      .from('payment_channels')
      .select('id, name')
      .eq('is_active', true)
      .then(({ data }) => {
        if (data) setPaymentChannels(data)
      })
  }, [])

  useEffect(() => {
    if (profile) {
      setPhone(profile.phoneNumber || '')
      setPaymentId(profile.paymentChannelId || '')
      setPaymentAccount(profile.paymentAccount || '')
      supabase
        .from('payroll_items')
        .select('id, position_title, base_salary_idr, incentive_idr, deduction_idr, net_pay_idr, status, paid_at, proof_url, payroll_runs(period_month)')
        .eq('employee_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(12)
        .then(({ data }) => {
          if (data) setPayslips(data)
        })
    }
  }, [profile])

  if (!profile) return null

  const seniority = getSeniority(profile.currentExp)

  const handleSave = async () => {
    if (!profile) return
    setIsSaving(true)
    try {
      let newAvatar = profile.avatarUrl
      let newIdentity = profile.identityCardUrl

      if (avatarFile) newAvatar = await uploadToCloudinary(avatarFile)
      if (identityFile) newIdentity = await uploadToCloudinary(identityFile)

      const updates = {
        phone_number: phone,
        payment_channel_id: paymentId || null,
        payment_account: paymentAccount,
        avatar_url: newAvatar,
        identity_card_url: newIdentity,
      }

      const { error } = await supabase
        .from('employee_profiles')
        .update(updates)
        .eq('id', profile.id)
      if (error) throw error

      await refreshProfile()
      setIsEditing(false)
      setAvatarFile(null)
      setIdentityFile(null)
    } catch (err: any) {
      await showAlert('Gagal memperbarui profil: ' + err.message, 'Error')
    } finally {
      setIsSaving(false)
    }
  }

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 6) {
      await showAlert('Password baru minimal 6 karakter.', 'Validasi')
      return
    }
    if (newPassword !== confirmNewPassword) {
      await showAlert('Konfirmasi password tidak cocok.', 'Validasi')
      return
    }
    setIsUpdatingPassword(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
      setNewPassword('')
      setConfirmNewPassword('')
      await showAlert('Password akun Anda berhasil diperbarui.', 'Berhasil')
    } catch (err: any) {
      await showAlert('Gagal mengubah password: ' + err.message, 'Error')
    } finally {
      setIsUpdatingPassword(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-12">
      <header className="flex flex-col gap-4 border-b border-[#0B0B0D]/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0B0B0D]">My Profile</h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Kelola data pribadi, rekening pencairan, dan ringkasan karier Anda.
          </p>
        </div>

        {!isEditing ? (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="min-h-[44px] self-start rounded-full bg-[#0B0B0D] px-5 py-2 text-xs font-bold text-white hover:bg-[#27272A]"
          >
            Edit Profil
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setIsEditing(false)
                setAvatarFile(null)
                setIdentityFile(null)
              }}
              className="min-h-[44px] rounded-full border border-[#0B0B0D]/20 bg-white px-4 py-2 text-xs font-semibold text-[#0B0B0D]"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={isSaving}
              className="min-h-[44px] rounded-full bg-[#0B0B0D] px-5 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        )}
      </header>

      <div className="grid gap-6 md:grid-cols-12">
        {/* LEFT COLUMN */}
        <div className="space-y-5 md:col-span-4">
          <div className="flex flex-col items-center rounded-[24px] border border-[#0B0B0D]/8 bg-white p-6 text-center">
            <div className="group relative mb-4 h-28 w-28">
              {avatarFile || (profile.avatarUrl && !avatarError) ? (
                <img
                  src={avatarFile ? URL.createObjectURL(avatarFile) : profile.avatarUrl!}
                  alt={profile.name}
                  onError={() => setAvatarError(true)}
                  className="h-full w-full rounded-full border border-[#0B0B0D]/15 object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-full bg-[#0B0B0D] text-3xl font-bold text-white">
                  {profile.name ? profile.name.charAt(0).toUpperCase() : '?'}
                </div>
              )}
              {isEditing && (
                <label className="absolute inset-0 flex cursor-pointer items-center justify-center rounded-full bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
                  <span className="text-xs font-semibold text-white">Ganti</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                  />
                </label>
              )}
            </div>

            <h2 className="flex items-center justify-center gap-1.5 text-lg font-bold text-[#0B0B0D]">
              {profile.name}
              {profile.is_approved && <VerifiedBadge className="h-5 w-5" />}
            </h2>
            <p className="mt-0.5 text-xs text-[#52525B]">{profile.email}</p>

            <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#F2F2F4] px-3 py-1 text-xs font-semibold text-[#0B0B0D]">
              <span className="h-2 w-2 rounded-full bg-[#0B0B0D]" aria-hidden="true" />
              {profile.is_approved ? 'Aktif & Terverifikasi' : 'Menunggu Persetujuan'}
            </span>
          </div>

          <div className="on-dark rounded-[24px] bg-[#0B0B0D] p-6 text-center text-white">
            <p className="text-[11px] font-semibold text-white/65">Nomor Registrasi Karyawan</p>
            <p className="mt-2 text-2xl font-extrabold tracking-wider">
              RNZ-{profile.id.substring(0, 8).toUpperCase()}
            </p>
            <p className="mt-2 text-[11px] text-white/55">NDA Tertandatangani</p>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-5 md:col-span-8">
          <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-7">
            <h2 className="mb-5 text-base font-bold text-[#0B0B0D]">
              Kontak & Informasi Pembayaran
            </h2>

            <div className="space-y-4">
              <div>
                <label htmlFor="profile-phone" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                  Nomor Telepon
                </label>
                {isEditing ? (
                  <input
                    id="profile-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+62..."
                    className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-4 py-2 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                  />
                ) : (
                  <p className="text-sm font-semibold text-[#0B0B0D]">{profile.phoneNumber || '-'}</p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="profile-channel" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                    Bank / E-Wallet
                  </label>
                  {isEditing ? (
                    <select
                      id="profile-channel"
                      value={paymentId}
                      onChange={(e) => setPaymentId(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-white px-3.5 py-2 text-sm text-[#0B0B0D]"
                    >
                      <option value="">Pilih bank / e-wallet</option>
                      {paymentChannels.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="text-sm font-semibold text-[#0B0B0D]">
                      {paymentChannels.find((c) => c.id === profile.paymentChannelId)?.name || 'Belum diatur'}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="profile-account" className="mb-1.5 block text-xs font-semibold text-[#52525B]">
                    Nomor Rekening
                  </label>
                  {isEditing ? (
                    <input
                      id="profile-account"
                      type="text"
                      value={paymentAccount}
                      onChange={(e) => setPaymentAccount(e.target.value)}
                      placeholder="0123456789"
                      className="min-h-[44px] w-full rounded-xl border border-[#0B0B0D]/15 bg-[#F2F2F4] px-4 py-2 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                    />
                  ) : (
                    <p className="text-sm font-semibold text-[#0B0B0D]">
                      {profile.paymentAccount || 'Belum diatur'}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {!profile.paymentChannelId && !isEditing && (
              <div className="mt-5 rounded-2xl border border-[#0B0B0D]/15 bg-[#F2F2F4] p-4 text-xs font-medium text-[#0B0B0D]">
                Lengkapi informasi rekening pembayaran untuk dapat mengajukan penarikan saldo.
              </div>
            )}
          </div>

          <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-7">
            <h2 className="mb-5 text-base font-bold text-[#0B0B0D]">Ringkasan Karier</h2>

            <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
              <div>
                <p className="text-xs text-[#71717A]">Jabatan</p>
                <p className="mt-1 text-sm font-bold text-[#0B0B0D]">
                  {position ? position.title : 'Belum diatur'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#71717A]">Departemen</p>
                <p className="mt-1 text-sm font-bold text-[#0B0B0D]">
                  {position ? position.category : '-'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#71717A]">Senioritas</p>
                <p className="mt-1 text-sm font-bold text-[#0B0B0D]">{seniority}</p>
              </div>
              <div>
                <p className="text-xs text-[#71717A]">Total EXP</p>
                <p className="mt-1 text-sm font-bold text-[#0B0B0D]">
                  {(profile.currentExp || 0).toLocaleString('id-ID')} EXP
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-5 border-t border-[#0B0B0D]/8 pt-5 sm:grid-cols-2">
              <div>
                <p className="text-xs text-[#4B4B52]">Saldo Tersedia</p>
                <p className="mt-1 text-2xl font-extrabold text-[#0B0B0D]">
                  Rp {(profile.balanceIdr || 0).toLocaleString('id-ID')}
                </p>
                <p className="text-xs text-[#4B4B52]">
                  Role akses: <span className="font-semibold text-[#0B0B0D]">{profile.appRole}</span>
                </p>
              </div>

              <div className="border-t border-[#0B0B0D]/8 pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-[#4B4B52]">Kepemilikan Saham</p>
                  {(profile.sharePct ?? 0) > 0 && (
                    <Link
                      to="/finance"
                      className="text-[11px] font-bold text-[#0B0B0D] underline underline-offset-2"
                    >
                      Pertumbuhan Bisnis
                    </Link>
                  )}
                </div>
                <p className="mt-1 text-2xl font-extrabold text-[#0B0B0D]">
                  {(profile.sharePct ?? 0) > 0 ? `${profile.sharePct}%` : '0%'}
                </p>
                <p className="text-xs text-[#4B4B52]">
                  {(profile.sharePct ?? 0) > 51
                    ? 'Pemegang Saham Mayoritas (Hak Billing Aktif)'
                    : (profile.sharePct ?? 0) > 0
                      ? `${(profile.shareUnits || 0) > 0 ? `${profile.shareUnits?.toLocaleString('id-ID')} unit · ` : ''}Pemegang Saham Rinz Group`
                      : 'Belum tercatat di Cap Table'}
                </p>
              </div>
            </div>
          </div>

          {payslips.length > 0 && (
            <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-7">
              <h2 className="mb-1 text-base font-bold text-[#0B0B0D]">Riwayat Slip Gaji</h2>
              <p className="mb-4 text-xs text-[#4B4B52]">
                Rincian gaji pokok, insentif, dan potongan bulanan Anda.
              </p>
              <div className="divide-y divide-[#0B0B0D]/8">
                {payslips.map((slip) => {
                  const runObj = Array.isArray(slip.payroll_runs)
                    ? slip.payroll_runs[0]
                    : slip.payroll_runs
                  return (
                    <div
                      key={slip.id}
                      className="flex flex-col justify-between gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#0B0B0D]">
                          Periode {runObj?.period_month || '-'}
                        </p>
                        <p className="text-xs text-[#4B4B52]">
                          Pokok Rp {Number(slip.base_salary_idr || 0).toLocaleString('id-ID')}
                          {Number(slip.incentive_idr || 0) > 0
                            ? ` + Insentif Rp ${Number(slip.incentive_idr).toLocaleString('id-ID')}`
                            : ''}
                          {Number(slip.deduction_idr || 0) > 0
                            ? ` - Potongan Rp ${Number(slip.deduction_idr).toLocaleString('id-ID')}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="text-sm font-extrabold tabular-nums text-[#0B0B0D]">
                            Rp {Number(slip.net_pay_idr || 0).toLocaleString('id-ID')}
                          </p>
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              slip.status === 'paid'
                                ? 'bg-[#ECFDF5] text-[#065F46]'
                                : 'bg-[#F6F6F5] text-[#4B4B52]'
                            }`}
                          >
                            {slip.status === 'paid' ? 'Dibayar' : 'Diproses'}
                          </span>
                        </div>
                        {slip.proof_url && (
                          <a
                            href={slip.proof_url}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 py-1.5 text-xs font-semibold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:!text-white"
                          >
                            Bukti
                          </a>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className="rounded-[24px] border border-[#0B0B0D]/8 bg-white p-7">
            <h2 className="mb-1 text-base font-bold text-[#0B0B0D]">Ubah Password</h2>
            <p className="mb-4 text-xs text-[#4B4B52]">
              Atur password baru langsung dari akun yang sedang login (termasuk setelah membuka tautan reset).
            </p>
            <form onSubmit={handleUpdatePassword} className="grid gap-3 sm:grid-cols-3 sm:items-end">
              <div>
                <label htmlFor="profile-new-pw" className="mb-1 block text-xs font-semibold text-[#52525B]">
                  Password Baru
                </label>
                <input
                  id="profile-new-pw"
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 6 karakter"
                  className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                />
              </div>
              <div>
                <label htmlFor="profile-confirm-pw" className="mb-1 block text-xs font-semibold text-[#52525B]">
                  Konfirmasi Password
                </label>
                <input
                  id="profile-confirm-pw"
                  type="password"
                  required
                  minLength={6}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Ulangi password"
                  className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/15 bg-[#F6F6F5] px-3 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={isUpdatingPassword || !newPassword}
                className="min-h-[42px] rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
              >
                {isUpdatingPassword ? 'Menyimpan...' : 'Simpan Password'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
