import { useState, useEffect } from 'react'
import { supabase } from '../../services/supabase'
import { useUI } from '../../context/UIContext'
import { uploadToCloudinary } from '../../services/cloudinary'
import { sendPushNotification } from '../../services/notify'

export function AdminWithdrawalsPage() {
  const { showAlert, showConfirm } = useUI()
  const [activeTab, setActiveTab] = useState<'requests' | 'channels'>('requests')
  
  // Channels State
  const [channels, setChannels] = useState<any[]>([])
  const [newChannelName, setNewChannelName] = useState('')
  const [isAddingChannel, setIsAddingChannel] = useState(false)
  
  // Requests State
  const [withdrawals, setWithdrawals] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(false)

  // Approval State
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<any>(null)
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)

  useEffect(() => {
    fetchChannels()
    fetchWithdrawals()
  }, [])

  const fetchChannels = async () => {
    const { data } = await supabase.from('payment_channels').select('*').order('created_at')
    if (data) setChannels(data)
  }

  const fetchWithdrawals = async () => {
    setIsLoading(true)
    const { data } = await supabase.from('withdrawals').select('*, employee_profiles(name, payment_account, payment_channels(name))').order('created_at', { ascending: false })
    if (data) setWithdrawals(data)
    setIsLoading(false)
  }

  // CHANNEL HANDLERS
  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newChannelName.trim()) return
    setIsAddingChannel(true)
    try {
      const { error } = await supabase.from('payment_channels').insert([{ name: newChannelName }])
      if (error) throw error
      await showAlert('Payment channel added successfully!', 'Success')
      setNewChannelName('')
      await fetchChannels()
    } catch (err: any) {
      await showAlert('Error adding channel: ' + err.message, 'Error')
    } finally {
      setIsAddingChannel(false)
    }
  }

  const handleToggleChannel = async (id: string, currentStatus: boolean) => {
    const { error } = await supabase.from('payment_channels').update({ is_active: !currentStatus }).eq('id', id)
    if (error) await showAlert('Error: ' + error.message, 'Update Failed')
    else fetchChannels()
  }

  // WITHDRAWAL HANDLERS
  const handleProcess = async (id: string, action: 'approve' | 'reject') => {
    if (action === 'reject') {
      if (!await showConfirm('Are you sure you want to reject this withdrawal? The RVC will be refunded to the employee.', 'Reject Withdrawal')) return
      setIsProcessing(true)
      try {
        const { error } = await supabase.rpc('process_withdrawal', { p_withdrawal_id: id, p_action: 'reject' })
        if (error) throw error
        await showAlert('Withdrawal rejected successfully.', 'Success')
        await fetchWithdrawals()
      } catch (err: any) {
        await showAlert('Error rejecting: ' + err.message, 'Error')
      } finally {
        setIsProcessing(false)
      }
    } else {
      // Approve opens modal
      const w = withdrawals.find(w => w.id === id)
      setSelectedWithdrawal(w)
    }
  }

  const submitApproval = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedWithdrawal || !proofFile) return
    setIsProcessing(true)
    try {
      // 1. Upload proof
      const proofUrl = await uploadToCloudinary(proofFile)
      
      // 2. Call RPC
      const { error } = await supabase.rpc('process_withdrawal', {
        p_withdrawal_id: selectedWithdrawal.id,
        p_action: 'approve',
        p_proof_url: proofUrl
      })
      if (error) throw error
      
      await showAlert('Withdrawal approved successfully.', 'Success')
      
      // Notify the employee
      sendPushNotification(
        [selectedWithdrawal.employee_id],
        'Withdraw Disetujui 💰',
        `Penarikan sebesar ${selectedWithdrawal.amount_rvc} RVC Anda telah berhasil diproses. Cek rekening Anda.`,
        '/'
      );

      setSelectedWithdrawal(null)
      setProofFile(null)
      await fetchWithdrawals()
    } catch (err: any) {
      await showAlert('Approval failed: ' + err.message, 'Error')
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="space-y-8 pb-20">
      <div>
        <h1 className="font-(--font-display) text-3xl text-white">Withdrawals</h1>
        <p className="mt-2 text-sm text-white/60">Manage employee RVC cashouts and payment channels.</p>
      </div>

      <div className="flex gap-4 border-b border-white/10 pb-1">
        <button 
          onClick={() => setActiveTab('requests')}
          className={`pb-2 text-sm font-semibold tracking-widest uppercase transition-colors border-b-2 ${
            activeTab === 'requests' ? 'border-[#d0b06f] text-[#d0b06f]' : 'border-transparent text-white/40 hover:text-white/80'
          }`}
        >
          Withdrawal Requests
        </button>
        <button 
          onClick={() => setActiveTab('channels')}
          className={`pb-2 text-sm font-semibold tracking-widest uppercase transition-colors border-b-2 ${
            activeTab === 'channels' ? 'border-[#d0b06f] text-[#d0b06f]' : 'border-transparent text-white/40 hover:text-white/80'
          }`}
        >
          Payment Channels
        </button>
      </div>

      {activeTab === 'requests' && (
        <div className="rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
          {isLoading ? (
            <p className="text-white/40">Loading...</p>
          ) : (
            <>
              {/* Mobile View: Cards */}
              <div className="md:hidden space-y-4">
                {withdrawals.length === 0 ? (
                  <p className="text-center text-white/40 py-8 border border-dashed border-white/20 rounded-2xl bg-black/40 text-sm">No withdrawals found.</p>
                ) : (
                  withdrawals.map(w => (
                    <div key={w.id} className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-semibold text-white">{w.employee_profiles?.name}</p>
                          <p className="text-[10px] text-white/50">{new Date(w.created_at).toLocaleDateString()}</p>
                        </div>
                        <span className={`px-2 py-1 rounded text-[10px] uppercase tracking-wider font-bold ${
                          w.status === 'pending' ? 'bg-blue-500/20 text-blue-400' :
                          w.status === 'approved' ? 'bg-green-500/20 text-green-400' :
                          'bg-red-500/20 text-red-400'
                        }`}>
                          {w.status}
                        </span>
                      </div>
                      
                      <div className="bg-black/20 p-3 rounded-xl border border-white/5">
                        <p className="text-[#d0b06f] font-bold text-lg leading-none">RVC {w.amount_rvc}</p>
                        <p className="text-[10px] text-white/60 mt-1">
                          {w.employee_profiles?.payment_channels?.name || 'Unknown Channel'} - {w.employee_profiles?.payment_account || 'No Account'}
                        </p>
                      </div>

                      {(w.status === 'pending' || (w.status === 'approved' && w.proof_url)) && (
                        <div className="flex gap-2 justify-end mt-1">
                          {w.status === 'pending' && (
                            <>
                              <button onClick={() => handleProcess(w.id, 'reject')} className="px-3 py-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-semibold transition-colors flex-1">
                                Reject
                              </button>
                              <button onClick={() => handleProcess(w.id, 'approve')} className="px-3 py-2 rounded-lg bg-green-500/10 hover:bg-green-500/20 text-green-400 text-xs font-semibold transition-colors flex-1">
                                Approve
                              </button>
                            </>
                          )}
                          {w.status === 'approved' && w.proof_url && (
                            <a href={w.proof_url} target="_blank" rel="noreferrer" className="block w-full text-center px-3 py-2 rounded-lg bg-[#d0b06f]/10 hover:bg-[#d0b06f]/20 text-[#d0b06f] text-xs font-semibold transition-colors">
                              View Transfer Proof
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Desktop View: Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm text-white/80">
                  <thead className="border-b border-white/10 text-xs tracking-widest text-white/40 uppercase">
                    <tr>
                      <th className="pb-4 font-medium">Date</th>
                      <th className="pb-4 font-medium">Employee</th>
                      <th className="pb-4 font-medium">Amount & Payout Info</th>
                      <th className="pb-4 font-medium">Status</th>
                      <th className="pb-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {withdrawals.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-white/40">No withdrawals found.</td>
                      </tr>
                    ) : (
                      withdrawals.map(w => (
                        <tr key={w.id}>
                          <td className="py-4 whitespace-nowrap">
                            {new Date(w.created_at).toLocaleDateString()}
                          </td>
                          <td className="py-4">
                            <p className="font-semibold text-white">{w.employee_profiles?.name}</p>
                          </td>
                          <td className="py-4">
                            <p className="text-[#d0b06f] font-bold text-lg mb-1">RVC {w.amount_rvc}</p>
                            <p className="text-xs text-white/60">
                              {w.employee_profiles?.payment_channels?.name || 'Unknown Channel'} - {w.employee_profiles?.payment_account || 'No Account'}
                            </p>
                          </td>
                          <td className="py-4">
                            <span className={`px-2 py-1 rounded text-[10px] uppercase tracking-wider font-bold ${
                              w.status === 'pending' ? 'bg-blue-500/20 text-blue-400' :
                              w.status === 'approved' ? 'bg-green-500/20 text-green-400' :
                              'bg-red-500/20 text-red-400'
                            }`}>
                              {w.status}
                            </span>
                          </td>
                          <td className="py-4 text-right space-x-2">
                            {w.status === 'pending' && (
                              <>
                                <button onClick={() => handleProcess(w.id, 'approve')} className="px-3 py-1.5 rounded-lg bg-green-500/20 hover:bg-green-500/30 text-green-400 text-xs font-semibold transition-colors">
                                  Approve
                                </button>
                                <button onClick={() => handleProcess(w.id, 'reject')} className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-400 text-xs font-semibold transition-colors">
                                  Reject
                                </button>
                              </>
                            )}
                            {w.status === 'approved' && w.proof_url && (
                              <a href={w.proof_url} target="_blank" rel="noreferrer" className="inline-block px-3 py-1.5 rounded-lg bg-[#d0b06f]/10 hover:bg-[#d0b06f]/20 text-[#d0b06f] text-xs font-semibold transition-colors">
                                View Proof
                              </a>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'channels' && (
        <div className="grid md:grid-cols-2 gap-8">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
            <h2 className="text-sm font-semibold tracking-widest text-white/80 uppercase mb-6">Payment Channels</h2>
            <div className="space-y-4">
              {channels.map(c => (
                <div key={c.id} className="flex justify-between items-center p-4 rounded-xl border border-white/5 bg-black/40">
                  <span className="font-semibold text-white">{c.name}</span>
                  <button 
                    onClick={() => handleToggleChannel(c.id, c.is_active)}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg ${
                      c.is_active ? 'bg-green-500/20 text-green-400 hover:bg-red-500/20 hover:text-red-400' : 'bg-white/10 text-white/40 hover:bg-green-500/20 hover:text-green-400'
                    }`}
                  >
                    {c.is_active ? 'Active' : 'Inactive'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-[#d0b06f]/20 bg-[#d0b06f]/5 p-6 sm:p-8 h-fit">
            <h2 className="text-sm font-semibold tracking-widest text-[#d0b06f] uppercase mb-6">Add New Channel</h2>
            <form onSubmit={handleAddChannel} className="space-y-4">
              <div>
                <label className="block text-xs text-white/60 mb-2">Channel Name (e.g. BCA, OVO, GoPay)</label>
                <input 
                  type="text" 
                  required
                  value={newChannelName}
                  onChange={e => setNewChannelName(e.target.value)}
                  className="w-full rounded-xl bg-black/60 border border-white/10 px-4 py-3 text-white outline-none focus:border-[#d0b06f]"
                  placeholder="Bank Name / Wallet"
                />
              </div>
              <button 
                type="submit" 
                disabled={isAddingChannel || !newChannelName}
                className="w-full py-3 rounded-xl bg-[#d0b06f] hover:bg-[#d0b06f]/80 disabled:opacity-50 text-sm font-semibold text-black transition-colors"
              >
                {isAddingChannel ? 'Adding...' : '+ Add Channel'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* APPROVAL MODAL */}
      {selectedWithdrawal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0a0a0a] p-8 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-linear-to-r from-transparent via-green-400 to-transparent opacity-50"></div>
            
            <h2 className="font-(--font-display) text-2xl text-white mb-2">Approve Withdrawal</h2>
            <p className="text-sm text-white/60 mb-6">Upload transfer proof to complete the withdrawal process.</p>
            
            <div className="bg-green-500/5 border border-green-500/20 rounded-2xl p-4 mb-6">
              <p className="text-xs text-white/40 uppercase tracking-widest mb-1">Transfer to:</p>
              <p className="font-semibold text-white">{selectedWithdrawal.employee_profiles?.name}</p>
              <p className="text-[#d0b06f] font-bold text-xl my-2">Rp {(selectedWithdrawal.amount_rvc * 10).toLocaleString('id-ID')}</p>
              <p className="text-sm text-white/80">
                {selectedWithdrawal.employee_profiles?.payment_channels?.name} - <span className="font-mono">{selectedWithdrawal.employee_profiles?.payment_account}</span>
              </p>
            </div>

            <form onSubmit={submitApproval} className="space-y-6">
              <div>
                <label className="block text-xs font-semibold tracking-widest text-white/40 uppercase mb-2">Transfer Receipt Image</label>
                <label className="block w-full border-2 border-dashed border-white/20 rounded-xl p-8 text-center cursor-pointer hover:border-[#d0b06f]/50 bg-black/20">
                  <span className="text-sm text-white/80 block mb-1">
                    {proofFile ? proofFile.name : 'Click to Upload Proof'}
                  </span>
                  <span className="text-[10px] text-white/40">JPEG, PNG only</span>
                  <input type="file" accept="image/*" required className="hidden" onChange={e => setProofFile(e.target.files?.[0] || null)} />
                </label>
              </div>

              <div className="flex gap-3">
                <button 
                  type="button" 
                  onClick={() => { setSelectedWithdrawal(null); setProofFile(null); }}
                  className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-sm font-semibold text-white transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={isProcessing || !proofFile}
                  className="flex-1 py-3 rounded-xl bg-green-500 hover:bg-green-400 disabled:opacity-50 disabled:hover:bg-green-500 text-sm font-bold text-black transition-colors"
                >
                  {isProcessing ? 'Uploading...' : 'Confirm Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
