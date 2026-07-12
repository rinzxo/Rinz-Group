import { useState } from 'react'
import { useMember } from '../context/MemberContext'
import { supabase } from '../services/supabase'
import { useUI } from '../context/UIContext'

export function NdaGateway({ children }: { children: React.ReactNode }) {
  const { profile, refreshProfile } = useMember()
  const { showAlert } = useUI()
  const [isAgree, setIsAgree] = useState(false)
  const [isSigning, setIsSigning] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)

  // Only block if they are approved but haven't signed the NDA
  if (!profile) return <>{children}</>
  if (!profile.is_approved) return <>{children}</>
  if (profile.nda_signed_at && !showSuccess) return <>{children}</>

  const handleSign = async () => {
    if (!isAgree) {
      await showAlert('You must check the agreement box.', 'Validation Error')
      return
    }
    setIsSigning(true)

    const now = new Date().toISOString()
    const { error } = await supabase
      .from('employee_profiles')
      .update({ nda_signed_at: now })
      .eq('id', profile.id)

    if (error) {
      await showAlert('Failed to sign NDA: ' + error.message, 'Error')
      setIsSigning(false)
    } else {
      setShowSuccess(true)
    }
  }

  const handleFinish = async () => {
    await refreshProfile()
  }

  const currentDate = new Date().toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' })
  const regCode = `RNZ-${profile.id.substring(0, 8).toUpperCase()}`

  if (showSuccess) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md p-4 overflow-y-auto">
        <div className="w-full max-w-sm rounded-3xl border border-green-500/30 bg-[#0a0a0a] shadow-2xl relative my-8 p-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-500/20 text-green-500 mb-6">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
              <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
          </div>
          <h2 className="font-(--font-display) text-2xl text-white mb-2">Tanda Tangan Berhasil!</h2>
          <p className="text-sm text-white/60 mb-8">NDA telah direkam secara digital.</p>
          
          <div className="bg-[#d0b06f]/10 border border-[#d0b06f]/30 rounded-2xl p-6 mb-8">
            <p className="text-[10px] font-bold tracking-widest text-[#d0b06f] uppercase mb-2">Kode Registrasi / ID Anda</p>
            <p className="font-mono text-3xl text-white tracking-wider">{regCode}</p>
          </div>

          <p className="text-xs text-white/40 mb-6">Harap simpan kode registrasi ini dengan baik sebagai identitas internal Anda.</p>

          <button
            onClick={handleFinish}
            className="w-full rounded-xl bg-white text-black hover:bg-white/90 py-3 text-sm font-bold tracking-widest uppercase transition-colors"
          >
            Masuk ke Dashboard
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-3xl border border-[#d0b06f]/30 bg-[#0a0a0a] shadow-2xl relative my-8">
        
        {/* Header */}
        <div className="border-b border-white/10 p-5 md:p-6">
          <h1 className="font-(--font-display) text-xl md:text-2xl text-[#d0b06f]">
            Surat Perjanjian Rahasia (NDA)
          </h1>
          <p className="mt-1 text-xs text-white/60">
            Dokumen ini wajib disetujui sebelum Anda dapat mengakses Rinz Group Member Portal.
          </p>
        </div>

        {/* Contract Body */}
        <div className="p-5 md:p-6 max-h-[35vh] overflow-y-auto text-xs text-white/80 space-y-4">
          <p className="font-bold">PERJANJIAN KERAHASIAAN (NON-DISCLOSURE AGREEMENT)</p>
          <p>Perjanjian ini dibuat dan ditandatangani pada tanggal <span className="text-[#d0b06f] font-bold">{currentDate}</span>, oleh dan antara:</p>
          <div className="pl-4 border-l-2 border-[#d0b06f]/50">
            <p><strong>Nama Perusahaan:</strong> Rinz Group</p>
            <p><strong>Selanjutnya disebut sebagai:</strong> Pihak Pertama (Pemberi Informasi)</p>
          </div>
          <p>dan</p>
          <div className="pl-4 border-l-2 border-[#d0b06f]/50">
            <p><strong>Nama Karyawan:</strong> {profile.name}</p>
            <p><strong>Email:</strong> {profile.email}</p>
            <p><strong>Jabatan:</strong> {profile.position?.title || 'Karyawan'}</p>
            <p><strong>Selanjutnya disebut sebagai:</strong> Pihak Kedua (Penerima Informasi)</p>
          </div>

          <hr className="border-white/10 my-6" />

          <p><strong>PASAL 1: DEFINISI INFORMASI RAHASIA</strong></p>
          <p>Informasi Rahasia meliputi namun tidak terbatas pada data perusahaan, strategi bisnis, daftar klien, informasi keuangan (termasuk saldo RVC perusahaan), dokumen teknis, kode sumber (source code), dan segala informasi operasional internal Rinz Group.</p>

          <p><strong>PASAL 2: KEWAJIBAN PIHAK KEDUA</strong></p>
          <ul className="list-disc pl-5 space-y-2">
            <li>Menjaga kerahasiaan penuh atas segala Informasi Rahasia yang diterima selama bekerja di Rinz Group.</li>
            <li>Tidak menyalin, membagikan, atau mendistribusikan Informasi Rahasia kepada pihak ketiga mana pun tanpa persetujuan tertulis dari Pihak Pertama.</li>
            <li>Hanya menggunakan Informasi Rahasia semata-mata untuk kepentingan pekerjaan di Rinz Group.</li>
          </ul>

          <p><strong>PASAL 3: SANKSI PELANGGARAN</strong></p>
          <p>Apabila Pihak Kedua terbukti membocorkan Informasi Rahasia, maka Rinz Group berhak untuk memberhentikan Pihak Kedua secara tidak hormat, menahan saldo RVC, serta menempuh jalur hukum sesuai dengan peraturan perundang-undangan yang berlaku di Republik Indonesia.</p>

          <p><strong>PASAL 4: PENUTUP</strong></p>
          <p>Dengan menekan tombol persetujuan di bawah ini, Pihak Kedua menyatakan telah membaca, memahami, dan menyetujui seluruh isi dari Perjanjian Kerahasiaan ini tanpa paksaan dari pihak mana pun.</p>
        </div>

        {/* Footer / Actions */}
        <div className="border-t border-white/10 bg-white/5 p-5 md:p-6 rounded-b-3xl">
          <label className="flex items-start gap-3 cursor-pointer">
            <input 
              type="checkbox" 
              checked={isAgree}
              onChange={(e) => setIsAgree(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-white/20 bg-black text-[#d0b06f] focus:ring-[#d0b06f]"
            />
            <span className="text-xs text-white/80 leading-relaxed">
              Saya, <strong className="text-white">{profile.name}</strong>, menyatakan persetujuan penuh terhadap ketentuan NDA ini dan bersedia menanggung konsekuensi hukum apabila terjadi pelanggaran.
            </span>
          </label>

          <button
            onClick={handleSign}
            disabled={!isAgree || isSigning}
            className="mt-5 w-full rounded-xl bg-linear-to-r from-[#d0b06f] to-[#927339] py-3 text-xs font-bold tracking-widest text-black uppercase transition-all hover:opacity-90 disabled:opacity-50 disabled:grayscale"
          >
            {isSigning ? 'Menandatangani...' : 'Tandatangani Dokumen Secara Digital'}
          </button>
        </div>
      </div>
    </div>
  )
}
