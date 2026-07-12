import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useState } from 'react'
import { supabase } from '../../services/supabase'
import { useMember } from '../../context/MemberContext'

export function LoginPage() {
  const navigate = useNavigate()
  const { refreshProfile } = useMember()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [isRegister, setIsRegister] = useState(false)
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus('loading')
    setErrorMsg(null)

    try {
      if (isRegister) {
        // Register Mode
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              name: fullName
            }
          }
        })

        if (error) throw error

        setStatus('success')
        setIsRegister(false)
        setErrorMsg('Registration successful. Please wait for Admin approval to login.')
        setEmail('')
        setPassword('')
      } else {
        // Login Mode
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })

        if (error) throw error

        // Check approval status
        const { data: profileData, error: profileError } = await supabase
          .from('employee_profiles')
          .select('is_approved')
          .eq('id', data.user.id)
          .single()

        if (profileError) {
           throw new Error('Profile lookup failed. Contact admin.')
        }

        if (!profileData?.is_approved) {
           await supabase.auth.signOut()
           throw new Error('Akses ditolak: Akun Anda sedang menunggu persetujuan dari Pemilik Perusahaan.')
        }

        setStatus('success')
        await refreshProfile()
        navigate('/') // Redirect to dashboard
      }
    } catch (err: any) {
      console.error(err)
      setErrorMsg(err.message || 'Authentication failed')
      setStatus('error')
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0a0c0e] px-6">
      <div className="pointer-events-none fixed inset-0 grid-glow opacity-30" />
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative w-full max-w-md rounded-[32px] border border-white/10 bg-white/2 p-8 sm:p-12 shadow-2xl backdrop-blur-md"
      >
        <div className="mb-10 text-center">
          <h1 className="font-(--font-display) text-3xl tracking-[-0.02em] text-white">
            {isRegister ? 'Register Account' : 'Rinz Member Portal'}
          </h1>
          <p className="mt-2 text-sm text-white/60">
            {isRegister ? 'Create an employee account' : 'Sign in to your employee account'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {errorMsg && (
            <div className={`rounded-xl border p-4 text-sm ${status === 'success' ? 'border-green-500/20 bg-green-500/10 text-green-200' : 'border-red-500/20 bg-red-500/10 text-red-200'}`}>
              {errorMsg}
            </div>
          )}

          {isRegister && (
            <div>
              <label className="mb-2 block text-xs font-medium tracking-widest text-white/60 uppercase">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                placeholder="John Doe"
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white placeholder-white/30 outline-none transition-colors focus:border-[#d0b06f] focus:bg-black/60"
              />
            </div>
          )}

          <div>
            <label className="mb-2 block text-xs font-medium tracking-widest text-white/60 uppercase">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="employee@gmail.com"
              className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white placeholder-white/30 outline-none transition-colors focus:border-[#d0b06f] focus:bg-black/60"
            />
          </div>
          <div>
            <label className="mb-2 block text-xs font-medium tracking-widest text-white/60 uppercase">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••"
              className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white placeholder-white/30 outline-none transition-colors focus:border-[#d0b06f] focus:bg-black/60"
            />
          </div>

          {!isRegister && (
            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 text-sm text-white/60">
                <input type="checkbox" className="rounded border-white/20 bg-transparent text-[#d0b06f]" />
                Remember me
              </label>
              <Link to="#" className="text-sm text-[#d0b06f] hover:underline">
                Forgot password?
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={status === 'loading'}
            className="mt-6 w-full rounded-xl bg-white px-4 py-3.5 text-sm font-semibold tracking-widest text-black uppercase transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
          >
            {status === 'loading' ? 'Processing...' : isRegister ? 'Register' : 'Sign In'}
          </button>
        </form>

        <div className="mt-8 text-center">
          <p className="text-sm text-white/60">
            {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button 
              onClick={() => {
                setIsRegister(!isRegister)
                setErrorMsg(null)
              }} 
              className="text-[#d0b06f] hover:underline"
            >
              {isRegister ? 'Sign In' : 'Register Here'}
            </button>
          </p>
        </div>
      </motion.div>
    </div>
  )
}
