import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import {
  AndroidLogo,
  ArrowLeft,
  BellRinging,
  CheckCircle,
  CloudArrowUp,
  DownloadSimple,
  Lightning,
  ShieldCheck,
} from '@phosphor-icons/react'
import { supabase } from '../services/supabase'

type ApkInfo = {
  available: boolean
  filename: string
  sizeBytes: number
  updatedAt: string | null
  downloadUrl: string
}

function getApiBase(): string {
  const isLocal =
    typeof window !== 'undefined' &&
    !Capacitor.isNativePlatform() &&
    (window.location.hostname === 'localhost' || window.location.hostname.endsWith('.localhost'))
  const fallback = isLocal ? 'http://localhost:4000/api' : 'https://api.rinzgroup.biz.id/api'
  const raw = (import.meta.env.VITE_API_BASE_URL || fallback).replace(/\/$/, '')
  return raw.endsWith('/api') ? raw : `${raw}/api`
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 MB'
  const mb = bytes / (1024 * 1024)
  return `${mb.toFixed(2)} MB`
}

export function DownloadAppPage() {
  const [apkInfo, setApkInfo] = useState<ApkInfo | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isHoldingAdmin, setIsHoldingAdmin] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadStatus, setUploadStatus] = useState<string | null>(null)

  const apiBase = getApiBase()

  const loadInfo = async () => {
    setIsLoading(true)
    try {
      const res = await fetch(`${apiBase}/app/apk-info`)
      if (res.ok) {
        setApkInfo((await res.json()) as ApkInfo)
      }
    } catch {
      setApkInfo(null)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadInfo()
    supabase.auth.getSession().then(async ({ data }) => {
      const uid = data?.session?.user?.id
      if (!uid) return
      const { data: ep } = await supabase
        .from('employee_profiles')
        .select('app_role')
        .eq('id', uid)
        .maybeSingle()
      if (ep?.app_role === 'holding_admin') setIsHoldingAdmin(true)
    })
  }, [])

  const handleUploadApk = async (file: File | null) => {
    if (!file) return
    setIsUploading(true)
    setUploadStatus(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch(`${apiBase}/app/upload-apk`, {
        method: 'POST',
        body: fd,
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(payload.error || payload.message || 'Gagal mengunggah APK')
      setUploadStatus('APK terbaru berhasil diunggah dan siap diunduh karyawan.')
      await loadInfo()
    } catch (err: any) {
      setUploadStatus('Gagal: ' + (err?.message || 'Terjadi kesalahan'))
    } finally {
      setIsUploading(false)
    }
  }

  const downloadUrl = apkInfo?.downloadUrl || `${apiBase}/app/download-apk`

  return (
    <div className="finance-workbench min-h-screen bg-[#F6F6F5] px-4 py-8 text-[#0B0B0D] sm:px-6 lg:py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* TOP NAV */}
        <header className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <img
              src="/assets/logo/RINZ.png"
              alt="Rinz Group"
              width={32}
              height={32}
              className="h-8 w-8 object-contain"
            />
            <span className="text-sm font-bold tracking-tight text-[#0B0B0D]">RINZ GROUP</span>
          </Link>

          <Link
            to="/login"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#0B0B0D]/15 bg-white px-3.5 text-xs font-semibold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:!text-white"
          >
            <ArrowLeft size={14} weight="bold" aria-hidden="true" />
            Buka Versi Web
          </Link>
        </header>

        {/* HERO DOWNLOAD CARD */}
        <section className="rounded-2xl border border-[#0B0B0D]/10 bg-white p-6 sm:p-9">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#0B0B0D]/12 bg-[#F6F6F5] p-3">
                <img
                  src="/assets/logo/RINZ.png"
                  alt="My Rinz Group"
                  width={44}
                  height={44}
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-[#0B0B0D]">
                    My Rinz Group
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#0B0B0D] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    <AndroidLogo size={12} weight="fill" aria-hidden="true" />
                    Android APK
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#4B4B52]">
                  Aplikasi mobile resmi internal Rinz Group untuk seluruh tim &amp; manajemen.
                </p>
              </div>
            </div>
          </div>

          {/* METADATA + DOWNLOAD CTA */}
          <div className="mt-7 flex flex-col justify-between gap-4 rounded-xl border border-[#0B0B0D]/10 bg-[#F6F6F5] p-5 sm:flex-row sm:items-center">
            <div className="space-y-1 text-xs">
              <p className="font-bold text-[#0B0B0D]">
                {isLoading
                  ? 'Memeriksa rilis terbaru...'
                  : apkInfo?.available
                    ? apkInfo.filename
                    : 'File APK sedang disiapkan'}
              </p>
              <p className="text-[#4B4B52]">
                {apkInfo?.available ? (
                  <>
                    Ukuran <strong className="text-[#0B0B0D]">{formatBytes(apkInfo.sizeBytes)}</strong>
                    {apkInfo.updatedAt && (
                      <>
                        {' '}
                        · Diperbarui{' '}
                        {new Date(apkInfo.updatedAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </>
                    )}
                  </>
                ) : (
                  'Jalankan build APK di GitHub Actions atau unggah file APK (Holding Admin).'
                )}
              </p>
            </div>

            {apkInfo?.available ? (
              <a
                href={downloadUrl}
                download="My-Rinz-Group.apk"
                className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0B0B0D] px-6 text-xs font-bold !text-white transition-colors hover:bg-[#27272A]"
              >
                <DownloadSimple size={17} weight="bold" aria-hidden="true" />
                Download APK
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0B0B0D]/25 px-6 text-xs font-bold text-white"
              >
                <DownloadSimple size={17} weight="bold" aria-hidden="true" />
                Belum Tersedia
              </button>
            )}
          </div>

          {/* FEATURES */}
          <div className="mt-7 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[#0B0B0D]/8 p-4">
              <BellRinging size={20} weight="bold" className="text-[#0B0B0D]" aria-hidden="true" />
              <h2 className="mt-2.5 text-xs font-bold text-[#0B0B0D]">Push Notifikasi Native</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#4B4B52]">
                Notifikasi misi baru, slip gaji, dan pesan divisi tetap masuk meski aplikasi ditutup.
              </p>
            </div>
            <div className="rounded-xl border border-[#0B0B0D]/8 p-4">
              <Lightning size={20} weight="bold" className="text-[#0B0B0D]" aria-hidden="true" />
              <h2 className="mt-2.5 text-xs font-bold text-[#0B0B0D]">Auto-Update Instan</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#4B4B52]">
                Cukup install 1 kali — setiap pembaruan fitur web otomatis hadir tanpa install ulang APK.
              </p>
            </div>
            <div className="rounded-xl border border-[#0B0B0D]/8 p-4">
              <ShieldCheck size={20} weight="bold" className="text-[#0B0B0D]" aria-hidden="true" />
              <h2 className="mt-2.5 text-xs font-bold text-[#0B0B0D]">Satu Akun Terpadu</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#4B4B52]">
                Login dengan email &amp; password portal member Anda. Mendukung Android 8.0 ke atas.
              </p>
            </div>
          </div>
        </section>

        {/* INSTALL GUIDE */}
        <section className="rounded-2xl border border-[#0B0B0D]/10 bg-white p-6">
          <h2 className="text-sm font-bold text-[#0B0B0D]">Cara Install di HP Android</h2>
          <ol className="mt-4 space-y-3 text-xs text-[#4B4B52]">
            <li className="flex items-start gap-2.5">
              <CheckCircle size={16} weight="bold" className="mt-0.5 shrink-0 text-[#0B0B0D]" aria-hidden="true" />
              <span>
                Tekan tombol <strong className="text-[#0B0B0D]">Download APK</strong> di atas langsung dari browser HP Android Anda.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle size={16} weight="bold" className="mt-0.5 shrink-0 text-[#0B0B0D]" aria-hidden="true" />
              <span>
                Buka file <code className="rounded bg-[#F6F6F5] px-1.5 py-0.5 font-mono text-[#0B0B0D]">My-Rinz-Group.apk</code> dari notifikasi unduhan. Jika diminta izin, aktifkan <strong className="text-[#0B0B0D]">Izinkan dari sumber ini</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle size={16} weight="bold" className="mt-0.5 shrink-0 text-[#0B0B0D]" aria-hidden="true" />
              <span>
                Buka aplikasi <strong className="text-[#0B0B0D]">My Rinz Group</strong>, login dengan akun karyawan Anda, dan izinkan notifikasi saat muncul pop-up.
              </span>
            </li>
          </ol>
        </section>

        {/* ADMIN APK UPLOADER */}
        {isHoldingAdmin && (
          <section className="rounded-2xl border border-[#0B0B0D]/15 bg-white p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-sm font-bold text-[#0B0B0D]">Panel Rilis APK (Holding Admin)</h2>
                <p className="mt-0.5 text-xs text-[#4B4B52]">
                  Unggah file <code className="font-mono">.apk</code> terbaru ke Cloudflare R2 untuk memperbarui tautan unduhan di atas.
                </p>
              </div>
              <label className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#0B0B0D]/20 bg-[#F6F6F5] px-4 text-xs font-bold text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white">
                <CloudArrowUp size={16} weight="bold" aria-hidden="true" />
                {isUploading ? 'Mengunggah...' : 'Unggah File .apk'}
                <input
                  type="file"
                  accept=".apk,application/vnd.android.package-archive"
                  disabled={isUploading}
                  className="hidden"
                  onChange={(e) => void handleUploadApk(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            {uploadStatus && (
              <p className="mt-3 rounded-lg bg-[#F6F6F5] px-3.5 py-2 text-xs font-semibold text-[#0B0B0D]">
                {uploadStatus}
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  )
}
