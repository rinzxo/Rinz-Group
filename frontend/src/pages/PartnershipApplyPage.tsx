import { useState, useEffect } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { submitLead } from '../services/site'
import { Reveal } from '../components/Reveal'
import { CustomSelect } from '../components/ui/CustomSelect'

export function PartnershipApplyPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const initialTier = searchParams.get('tier') || 'umkm'

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    tier: initialTier.toUpperCase(),
    message: '',
  })
  
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus('loading')

    try {
      const fullMessage = `[Target Tier: ${formData.tier}]\n\n${formData.message}`
      await submitLead({
        slug: 'partnership-application',
        name: formData.name,
        email: formData.email,
        company: formData.company,
        message: fullMessage,
      })
      setStatus('success')
    } catch (err) {
      console.error(err)
      setStatus('error')
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden pt-32 pb-24">
      <div className="mx-auto max-w-3xl px-6 sm:px-10">
        <Reveal className="mb-12">
          <button 
            onClick={() => navigate(-1)}
            className="mb-8 inline-flex items-center text-sm tracking-wide text-white/50 hover:text-white transition-colors"
          >
            ← Kembali
          </button>
          <h1 className="font-(--font-display) text-4xl tracking-tight text-white sm:text-5xl">
            Aplikasi Partnership
          </h1>
          <p className="mt-4 text-white/60 leading-relaxed text-sm sm:text-base max-w-xl">
            Lengkapi data diri dan detail perusahaan Anda di bawah ini. Tim kami akan segera meninjau dan menghubungi Anda untuk diskusi lebih lanjut.
          </p>
        </Reveal>

        <AnimatePresence mode="wait">
          {status === 'success' ? (
            <motion.div
              key="success"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-panel rounded-[32px] p-10 text-center flex flex-col items-center justify-center min-h-[400px]"
            >
              <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mb-6">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              </div>
              <h2 className="text-2xl font-semibold text-white mb-3">Terima Kasih!</h2>
              <p className="text-white/60 mb-8 max-w-md mx-auto">
                Aplikasi kemitraan Anda telah kami terima. Kami akan merespon melalui email yang Anda berikan dalam 1-2 hari kerja.
              </p>
              <button
                onClick={() => navigate('/')}
                className="rounded-full bg-white px-8 py-3 text-sm font-semibold text-black transition-colors hover:bg-white/90"
              >
                Kembali ke Beranda
              </button>
            </motion.div>
          ) : (
            <motion.form
              key="form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onSubmit={handleSubmit}
              className="glass-panel relative rounded-[32px] p-8 sm:p-10"
            >
              {status === 'error' && (
                <div className="mb-6 rounded-2xl bg-red-500/10 p-4 border border-red-500/20 text-red-400 text-sm">
                  Gagal mengirim aplikasi. Silakan coba lagi nanti.
                </div>
              )}

              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold tracking-wider text-white/50 uppercase">Nama Lengkap</label>
                    <input
                      required
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-white/30 focus:border-white/30 focus:outline-none focus:ring-1 focus:ring-white/30 transition-all"
                      placeholder="John Doe"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-semibold tracking-wider text-white/50 uppercase">Email Kerja</label>
                    <input
                      required
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-white/30 focus:border-white/30 focus:outline-none focus:ring-1 focus:ring-white/30 transition-all"
                      placeholder="john@company.com"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold tracking-wider text-white/50 uppercase">Nama Perusahaan / Bisnis</label>
                    <input
                      required
                      type="text"
                      name="company"
                      value={formData.company}
                      onChange={handleChange}
                      className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-white/30 focus:border-white/30 focus:outline-none focus:ring-1 focus:ring-white/30 transition-all"
                      placeholder="PT Usaha Jaya"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-semibold tracking-wider text-white/50 uppercase">Level Partnership</label>
                    <CustomSelect
                      value={formData.tier}
                      onChange={val => setFormData(prev => ({ ...prev, tier: val }))}
                      options={[
                        { label: 'UMKM', value: 'UMKM' },
                        { label: 'NETWORK & FRANCHISE', value: 'NETWORK' },
                        { label: 'ENTERPRISE', value: 'ENTERPRISE' }
                      ]}
                      className="w-full"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold tracking-wider text-white/50 uppercase">Pesan / Latar Belakang</label>
                  <textarea
                    required
                    name="message"
                    value={formData.message}
                    onChange={handleChange}
                    rows={5}
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-white/30 focus:border-white/30 focus:outline-none focus:ring-1 focus:ring-white/30 transition-all resize-none"
                    placeholder="Ceritakan sedikit tentang bisnis Anda dan apa yang ingin dikembangkan bersama Rinz Group..."
                  />
                </div>

                <button
                  type="submit"
                  disabled={status === 'loading'}
                  className="w-full rounded-2xl bg-white px-6 py-4 text-sm font-semibold text-black transition-colors hover:bg-white/90 disabled:opacity-50 flex justify-center items-center"
                >
                  {status === 'loading' ? (
                    <svg className="animate-spin h-5 w-5 text-black" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                  ) : (
                    'Kirim Aplikasi'
                  )}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </main>
  )
}
