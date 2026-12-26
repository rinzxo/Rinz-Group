import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { AndroidLogo, Eye, EyeSlash } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { supabase } from '../../services/supabase'
import { useMember } from '../../context/MemberContext'

type AuthMode = 'login' | 'register' | 'forgot' | 'recovery'

function normalizeLoginEmail(raw: string): string {
  const clean = raw.trim().toLowerCase()
  // Map short @client.rinzgroup login ID to RFC-valid Supabase auth email
  if (clean.endsWith('@client.rinzgroup')) return `${clean}.id`
  return clean
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const isClientPortalLogin = location.pathname.startsWith('/portal')
  const { refreshProfile } = useMember()
  const [mode, setMode] = useState<AuthMode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null)

  useEffect(() => {
    const hash = window.location.hash
    const search = window.location.search
    if (hash.includes('type=recovery') || search.includes('type=recovery')) {
      setMode('recovery')
    }

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setMode('recovery')
        setFeedbackMsg(null)
        setStatus('idle')
      }
    })

    return () => {
      sub.subscription.unsubscribe()
    }
  }, [])

  const switchMode = (next: AuthMode) => {
    setMode(next)
    setFeedbackMsg(null)
    setStatus('idle')
    setPassword('')
    setConfirmPassword('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus('loading')
    setFeedbackMsg(null)

    try {
      if (mode === 'forgot') {
        const redirectTo = `${window.location.origin}/login?type=recovery`
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo })
        if (error) throw error
        setStatus('success')
        setFeedbackMsg(
          'Tautan reset password telah dikirim ke email Anda. Periksa inbox atau folder spam.'
        )
        return
      }

      if (mode === 'recovery') {
        if (password.length < 6) {
          throw new Error('Password baru minimal 6 karakter.')
        }
        if (password !== confirmPassword) {
          throw new Error('Konfirmasi password tidak cocok.')
        }
        const { error } = await supabase.auth.updateUser({ password })
        if (error) throw error
        await supabase.auth.signOut()
        setStatus('success')
        setMode('login')
        setPassword('')
        setConfirmPassword('')
        setFeedbackMsg('Password berhasil diperbarui. Silakan masuk dengan password baru Anda.')
        return
      }

      if (mode === 'register') {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { name: fullName.trim() } },
        })
        if (error) throw error

        setStatus('success')
        setMode('login')
        setFeedbackMsg('Pendaftaran berhasil. Menunggu persetujuan Admin sebelum bisa login.')
        setEmail('')
        setPassword('')
        return
      }

      // Login
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizeLoginEmail(email),
        password: password.trim(),
      })
      if (error) throw error

      const { data: profileData, error: profileError } = await supabase
        .from('employee_profiles')
        .select('is_approved, app_role')
        .eq('id', data.user.id)
        .single()

      if (profileError) {
        throw new Error('Gagal membaca profil akun. Hubungi administrator.')
      }

      if (!profileData?.is_approved) {
        await supabase.auth.signOut()
        throw new Error('Akses ditolak: Akun Anda sedang menunggu persetujuan dari Pemilik Perusahaan.')
      }

      setStatus('success')
      await refreshProfile()
      navigate(profileData.app_role === 'client' ? '/portal' : '/')
    } catch (err: unknown) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Autentikasi gagal.')
      setStatus('error')
    }
  }

  const heading =
    mode === 'register'
      ? 'Buat Akun Member'
      : mode === 'forgot'
        ? 'Reset Password'
        : mode === 'recovery'
          ? 'Buat Password Baru'
          : isClientPortalLogin
            ? 'Rinz Client Portal'
            : 'Rinz Member Portal'

  const subtitle =
    mode === 'register'
      ? 'Daftarkan akun karyawan Rinz Group'
      : mode === 'forgot'
        ? 'Masukkan email akun untuk menerima tautan reset password'
        : mode === 'recovery'
          ? 'Masukkan password baru untuk akun Anda'
          : isClientPortalLogin
            ? 'Masuk dengan akun nama@client.rinzgroup untuk kirim tiket & cek tagihan'
            : 'Masuk ke ruang kerja internal Rinz Group'

  return (
    <div className="finance-workbench flex min-h-screen items-center justify-center bg-[#F6F6F5] px-5 py-10 text-[#0B0B0D]">
      <div className="w-full max-w-md rounded-xl border border-[#0B0B0D]/12 bg-white p-8 sm:p-9">
        <div className="mb-7 flex flex-col items-center text-center">
          <img
            src="/assets/logo/RINZ.png"
            alt="Rinz Group"
            width={40}
            height={40}
            className="mb-4 h-10 w-10 object-contain"
          />
          <h1 className="text-2xl font-bold tracking-tight text-[#0B0B0D]">{heading}</h1>
          <p className="mt-1.5 text-xs text-[#4B4B52]">{subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {feedbackMsg && (
            <div
              role="alert"
              className={`rounded-lg border p-3.5 text-xs font-medium ${
                status === 'success'
                  ? 'border-[#0B0B0D]/15 bg-[#F6F6F5] text-[#0B0B0D]'
                  : 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
              }`}
            >
              {feedbackMsg}
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label htmlFor="login-fullname" className="mb-1.5 block text-xs font-semibold text-[#27272A]">
                Nama Lengkap
              </label>
              <input
                id="login-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                placeholder="Nama lengkap Anda"
                className="min-h-[44px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 py-2 text-sm text-[#0B0B0D] placeholder:text-[#4B4B52] focus:border-[#0B0B0D] focus:bg-white"
              />
            </div>
          )}

          {mode !== 'recovery' && (
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-[#27272A]">
                Email
              </label>
              <input
                id="login-email"
                type={mode === 'login' ? 'text' : 'email'}
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder={isClientPortalLogin ? 'nama@client.rinzgroup' : 'nama@gmail.com atau nama@client.rinzgroup'}
                className="min-h-[44px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 py-2 text-sm text-[#0B0B0D] placeholder:text-[#4B4B52] focus:border-[#0B0B0D] focus:bg-white"
              />
            </div>
          )}

          {mode !== 'forgot' && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="login-password" className="text-xs font-semibold text-[#27272A]">
                  {mode === 'recovery' ? 'Password Baru' : 'Password'}
                </label>
                {mode === 'login' && !isClientPortalLogin && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-semibold text-[#4B4B52] underline underline-offset-2 hover:text-[#0B0B0D]"
                  >
                    Lupa password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder={mode === 'recovery' ? 'Minimal 6 karakter' : 'Masukkan password'}
                  className="min-h-[44px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] py-2 pr-11 pl-3.5 text-sm text-[#0B0B0D] placeholder:text-[#4B4B52] focus:border-[#0B0B0D] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[#4B4B52] hover:bg-black/5 hover:text-[#0B0B0D]"
                >
                  {showPassword ? <EyeSlash size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
          )}

          {mode === 'recovery' && (
            <div>
              <label htmlFor="login-confirm-password" className="mb-1.5 block text-xs font-semibold text-[#27272A]">
                Konfirmasi Password Baru
              </label>
              <input
                id="login-confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                placeholder="Ulangi password baru"
                className="min-h-[44px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 py-2 text-sm text-[#0B0B0D] placeholder:text-[#4B4B52] focus:border-[#0B0B0D] focus:bg-white"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={status === 'loading'}
            className="mt-2 min-h-[46px] w-full rounded-lg bg-[#0B0B0D] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#27272A] disabled:opacity-45"
          >
            {status === 'loading'
              ? 'Memproses...'
              : mode === 'register'
                ? 'Daftar Akun'
                : mode === 'forgot'
                  ? 'Kirim Tautan Reset'
                  : mode === 'recovery'
                    ? 'Simpan Password Baru'
                    : 'Masuk'}
          </button>
        </form>

        {!isClientPortalLogin && (
          <div className="mt-6 text-center text-xs text-[#4B4B52]">
            {mode === 'login' ? (
              <p>
              Belum punya akun?{' '}
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="font-bold text-[#0B0B0D] underline underline-offset-2"
              >
                Daftar di sini
              </button>
            </p>
          ) : (
            <p>
              Sudah ingat password?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="font-bold text-[#0B0B0D] underline underline-offset-2"
              >
                Kembali ke Login
              </button>
            </p>
            )}
          </div>
        )}

        {!isClientPortalLogin && !Capacitor.isNativePlatform() && (
          <div className="mt-5 border-t border-[#0B0B0D]/10 pt-4 text-center">
            <Link
              to="/download"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B4B52] hover:text-[#0B0B0D]"
            >
              <AndroidLogo size={15} weight="fill" aria-hidden="true" />
              Unduh Aplikasi Android (My Rinz Group)
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
