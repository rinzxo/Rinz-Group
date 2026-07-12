import { useState, useEffect } from 'react'
import { useMember } from '../../context/MemberContext'
import { getSeniority } from '../../types/member'
import { uploadToCloudinary } from '../../services/cloudinary'
import { supabase } from '../../services/supabase'
import { VerifiedBadge } from '../../components/VerifiedBadge'
import { useUI } from '../../context/UIContext'
import { CustomSelect } from '../../components/ui/CustomSelect'

export function ProfilePage() {
  const { profile, refreshProfile } = useMember()
  const { showAlert } = useUI()
  const position = profile?.position

  const [paymentChannels, setPaymentChannels] = useState<{id: string, name: string}[]>([])
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  
  // Edit state
  const [phone, setPhone] = useState('')
  const [paymentId, setPaymentId] = useState('')
  const [paymentAccount, setPaymentAccount] = useState('')
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [identityFile, setIdentityFile] = useState<File | null>(null)

  useEffect(() => {
    supabase.from('payment_channels').select('id, name').eq('is_active', true).then(({ data }) => {
      if (data) setPaymentChannels(data)
    })
  }, [])

  useEffect(() => {
    if (profile) {
      setPhone(profile.phoneNumber || '')
      setPaymentId(profile.paymentChannelId || '')
      setPaymentAccount(profile.paymentAccount || '')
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
        identity_card_url: newIdentity
      }

      const { error } = await supabase.from('employee_profiles').update(updates).eq('id', profile.id)
      if (error) throw error

      await refreshProfile()
      setIsEditing(false)
      setAvatarFile(null)
      setIdentityFile(null)
    } catch (err: any) {
      await showAlert('Error updating profile: ' + err.message, 'Update Failed')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-20">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="font-(--font-display) text-3xl text-white">My Profile</h1>
          <p className="text-sm text-white/50 mt-2">Manage your personal information and view your career progression.</p>
        </div>
        {!isEditing ? (
          <button onClick={() => setIsEditing(true)} className="px-6 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-semibold text-white transition-colors">
            Edit Profile
          </button>
        ) : (
          <div className="flex gap-2">
            <button onClick={() => { setIsEditing(false); setAvatarFile(null); setIdentityFile(null); }} className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-sm text-white/70">
              Cancel
            </button>
            <button onClick={handleSave} disabled={isSaving} className="px-6 py-2 rounded-xl bg-[#d0b06f] hover:bg-[#d0b06f]/80 text-sm font-semibold text-black transition-colors disabled:opacity-50">
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-3 gap-8">
        {/* LEFT COLUMN: Identity */}
        <div className="md:col-span-1 space-y-8">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 flex flex-col items-center text-center relative overflow-hidden">
            <div className="relative group w-32 h-32 mb-4">
              {profile.avatarUrl || avatarFile ? (
                <img 
                  src={avatarFile ? URL.createObjectURL(avatarFile) : profile.avatarUrl!} 
                  alt="Avatar" 
                  className="w-full h-full object-cover rounded-full border-4 border-[#d0b06f]/20"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center rounded-full bg-[#d0b06f]/20 text-4xl text-[#d0b06f]">
                  {profile.name ? profile.name.charAt(0).toUpperCase() : '?'}
                </div>
              )}
              {isEditing && (
                <label className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
                  <span className="text-xs font-semibold text-white">Change</span>
                  <input type="file" accept="image/*" className="hidden" onChange={e => setAvatarFile(e.target.files?.[0] || null)} />
                </label>
              )}
            </div>
            <h2 className="text-xl font-bold text-white flex items-center gap-1 justify-center">
              {profile.name}
              {profile.is_approved && <VerifiedBadge className="w-5 h-5 ml-1" />}
            </h2>
            <p className="text-sm text-white/60 mb-2">{profile.email}</p>
            
            <div className="flex items-center gap-2 mt-4 px-3 py-1 rounded-full bg-black/40 border border-white/10">
              <div className={`h-2 w-2 rounded-full ${profile.is_approved ? 'bg-green-400 shadow-[0_0_8px_rgba(74,222,128,0.5)]' : 'bg-red-400'}`} />
              <span className="text-xs font-medium text-white/80">
                {profile.is_approved ? 'Active & Approved' : 'Pending Approval'}
              </span>
            </div>
          </div>

          <div className="rounded-3xl border border-[#d0b06f]/20 bg-[#d0b06f]/5 p-6 text-center">
            <h3 className="text-[10px] font-bold tracking-widest text-[#d0b06f] uppercase mb-2">Nomor Registrasi Karyawan</h3>
            <p className="font-mono text-2xl text-white tracking-widest">
              RNZ-{profile.id.substring(0,8).toUpperCase()}
            </p>
            <p className="text-[10px] text-white/40 mt-3 uppercase tracking-widest">
              NDA Tertandatangani
            </p>
          </div>
        </div>

        {/* RIGHT COLUMN: Details & Stats */}
        <div className="md:col-span-2 space-y-8">
          
          {/* PERSONAL & PAYMENT INFO */}
          <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
            <h3 className="text-sm font-semibold tracking-widest text-white/70 uppercase mb-6">Personal & Payment Info</h3>
            
            <div className="space-y-6">
              <div>
                <label className="block text-xs font-semibold text-white/40 uppercase mb-2">Phone Number</label>
                {isEditing ? (
                  <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} className="w-full rounded-lg bg-black/60 border border-white/10 px-4 py-2.5 text-white outline-none focus:border-[#d0b06f]" placeholder="+62..." />
                ) : (
                  <p className="text-base text-white">{profile.phoneNumber || '-'}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-white/40 uppercase mb-2">Payment Channel</label>
                  {isEditing ? (
                    <CustomSelect 
                      options={paymentChannels.map(c => ({ label: c.name, value: c.id }))}
                      value={paymentId} 
                      onChange={setPaymentId} 
                      placeholder="-- Select Channel --"
                      className="w-full"
                    />
                  ) : (
                    <p className="text-base text-white">{paymentChannels.find(c => c.id === profile.paymentChannelId)?.name || 'Not Set'}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-white/40 uppercase mb-2">Account Number</label>
                  {isEditing ? (
                    <input type="text" value={paymentAccount} onChange={e => setPaymentAccount(e.target.value)} className="w-full rounded-lg bg-black/60 border border-white/10 px-4 py-2.5 text-white outline-none focus:border-[#d0b06f]" placeholder="0123456789" />
                  ) : (
                    <p className="text-base text-white">{profile.paymentAccount || 'Not Set'}</p>
                  )}
                </div>
              </div>
            </div>
            
            {!profile.paymentChannelId && !isEditing && (
              <div className="mt-6 rounded-xl border border-red-500/20 bg-red-500/5 p-4 flex gap-3 items-start">
                <svg className="w-5 h-5 text-red-400 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                <p className="text-xs text-red-200">
                  You must complete your Payment Information to be able to withdraw RVC.
                </p>
              </div>
            )}
          </div>

          {/* CAREER STATS */}
          <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
            <h3 className="text-sm font-semibold tracking-widest text-white/70 uppercase mb-6">Career Statistics</h3>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <div className="space-y-1">
                <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase">Position</span>
                <p className="text-sm font-semibold text-[#d0b06f]">{position ? position.title : 'Unassigned'}</p>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase">Department</span>
                <p className="text-sm font-medium text-white">{position ? position.category : 'N/A'}</p>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase">Seniority</span>
                <p className="text-sm font-medium text-white">{seniority}</p>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase">Total EXP</span>
                <p className="text-sm font-medium text-green-400">{profile.currentExp?.toLocaleString() || 0} EXP</p>
              </div>
            </div>
            
            <div className="mt-6 pt-6 border-t border-white/10">
              <div className="space-y-1">
                <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase">Available Wealth</span>
                <p className="font-(--font-display) text-3xl text-white">RVC {profile.totalRVC?.toLocaleString() || 0}</p>
                <p className="text-xs text-white/40 mt-1">≈ Rp {(profile.totalRVC * 10).toLocaleString('id-ID')}</p>
              </div>
            </div>
          </div>
          
        </div>
      </div>
    </div>
  )
}
