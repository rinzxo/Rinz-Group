import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useMember } from '../../context/MemberContext'
import { useUI } from '../../context/UIContext'
import { supabase } from '../../services/supabase'
import { uploadToCloudinary } from '../../services/cloudinary'
import type { MissionMessage, ObjectiveHistory } from '../../types/member'

export function MissionForumPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { profile, briefs, submitBrief, refreshProfile } = useMember()
  const { showAlert } = useUI()
  const mission = briefs.find(b => b.id === id)

  const [messages, setMessages] = useState<MissionMessage[]>([])
  const [objectiveHistory, setObjectiveHistory] = useState<ObjectiveHistory[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [isSending, setIsSending] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  
  // Edit objective
  const [isEditingObjective, setIsEditingObjective] = useState(false)
  const [newObjectiveText, setNewObjectiveText] = useState('')

  // Submit link
  const [submitLink, setSubmitLink] = useState('')

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const canEditObjective = profile && (profile.level >= 9 || profile.position?.category === 'C-Suite')

  useEffect(() => {
    if (id && profile) {
      fetchMissionData()
      
      const channel = supabase
        .channel(`mission_chat_${id}`)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'mission_messages', filter: `mission_id=eq.${id}` },
          (payload) => {
            const newMsg = payload.new as MissionMessage
            // Fetch sender info if needed, but for real-time we might just fetch the message again or rely on profile info
            if (newMsg.sender_id !== profile.id) {
              fetchMessages() // Safest way to get join data (employee_profiles)
            }
          }
        )
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'mission_objective_history', filter: `mission_id=eq.${id}` },
          () => {
            fetchHistory()
          }
        )
        .subscribe()

      return () => {
        supabase.removeChannel(channel)
      }
    }
  }, [id, profile])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const fetchMissionData = async () => {
    setIsLoading(true)
    await Promise.all([fetchMessages(), fetchHistory()])
    setIsLoading(false)
  }

  const fetchMessages = async () => {
    const { data } = await supabase
      .from('mission_messages')
      .select('*, employee_profiles(name, avatar_url, job_positions(title))')
      .eq('mission_id', id)
      .order('created_at', { ascending: true })
    if (data) setMessages(data as any)
  }

  const fetchHistory = async () => {
    const { data } = await supabase
      .from('mission_objective_history')
      .select('*, employee_profiles(name)')
      .eq('mission_id', id)
      .order('created_at', { ascending: false })
    if (data) setObjectiveHistory(data as any)
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if ((!newMessage.trim() && !imageFile) || !profile || !id || isSending) return

    setIsSending(true)
    const msg = newMessage.trim()
    const fileToSend = imageFile
    
    try {
      let uploadedImageUrl = null
      if (fileToSend) {
        uploadedImageUrl = await uploadToCloudinary(fileToSend)
      }

      const { error } = await supabase.from('mission_messages').insert([{
        mission_id: id,
        sender_id: profile.id,
        content: msg || 'Sent an image',
        image_url: uploadedImageUrl
      }])

      if (error) throw error
      setNewMessage('')
      setImageFile(null)
      fetchMessages() // re-fetch to get new message with relations
    } catch (error: any) {
      await showAlert('Failed to send message: ' + error.message, 'Error')
    } finally {
      setIsSending(false)
    }
  }

  const handleUpdateObjective = async () => {
    if (!newObjectiveText.trim() || !mission || !profile) return
    setIsLoading(true)
    
    try {
      // 1. Insert into history
      await supabase.from('mission_objective_history').insert([{
        mission_id: mission.id,
        old_description: mission.description,
        changed_by: profile.id
      }])
      
      // 2. Update job_brief
      const { error } = await supabase.from('job_briefs').update({
        description: newObjectiveText.trim()
      }).eq('id', mission.id)

      if (error) throw error

      // Reload window or fetch context
      await refreshProfile()
      setIsEditingObjective(false)
      setIsLoading(false)
    } catch (err: any) {
      await showAlert('Error updating objective: ' + err.message, 'Update Failed')
      setIsLoading(false)
    }
  }

  if (!mission) {
    return <div className="text-white p-8">Mission not found or not accessible.</div>
  }

  return (
    <div className="h-[calc(100vh-8rem)] md:h-[calc(100vh-6rem)] flex flex-col lg:flex-row gap-6 max-w-7xl mx-auto overflow-y-auto lg:overflow-hidden pb-10 lg:pb-0">
      
      {/* LEFT PANEL: Mission Details & History */}
      <div className="w-full lg:w-1/3 lg:min-w-[320px] flex flex-col gap-6 lg:overflow-y-auto lg:pr-2 lg:pb-8 shrink-0">
        
        <button onClick={() => navigate('/missions')} className="flex items-center gap-2 text-white/50 hover:text-white transition-colors shrink-0">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
          Back to Missions
        </button>

        <div className="bg-white/5 border border-white/10 rounded-3xl p-6 relative overflow-hidden shrink-0">
          <div className="absolute top-0 right-0 w-32 h-32 bg-[#d0b06f]/10 blur-3xl rounded-full"></div>
          
          <h1 className="font-(--font-display) text-2xl text-white mb-2">{mission.title}</h1>
          <div className="flex items-center gap-3 mb-6">
            <span className="text-xs font-semibold tracking-widest text-[#d0b06f] bg-[#d0b06f]/10 px-3 py-1.5 rounded-lg uppercase">
              {mission.status.replace('_', ' ')}
            </span>
            <span className="text-xs text-white/50">Due: {mission.deadline}</span>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold tracking-widest text-white/40 uppercase flex items-center gap-2">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                  Current Objective
                </h3>
                {canEditObjective && !isEditingObjective && (
                  <button 
                    onClick={() => { setIsEditingObjective(true); setNewObjectiveText(mission.description || '') }} 
                    className="flex items-center gap-1.5 px-3 py-1 bg-blue-500/10 text-blue-400 rounded-lg text-xs font-semibold hover:bg-blue-500/20 transition-colors"
                  >
                    Edit Objective
                  </button>
                )}
              </div>
              
              {isEditingObjective ? (
                <div className="space-y-3 bg-white/5 p-4 rounded-2xl border border-[#d0b06f]/20">
                  <label className="text-xs text-white/50 mb-1 block">Update the mission objective below. A history log will be created.</label>
                  <textarea 
                    value={newObjectiveText}
                    onChange={(e) => setNewObjectiveText(e.target.value)}
                    className="w-full bg-black/60 border border-white/10 rounded-xl p-4 text-sm text-white focus:outline-none focus:border-[#d0b06f] min-h-[140px] resize-y"
                    placeholder="Describe the objective..."
                  />
                  <div className="flex gap-2 justify-end pt-1">
                    <button onClick={() => setIsEditingObjective(false)} className="px-5 py-2 rounded-xl bg-white/10 text-xs font-semibold text-white hover:bg-white/20 transition-colors">Cancel</button>
                    <button onClick={handleUpdateObjective} className="px-5 py-2 rounded-xl bg-[#d0b06f] text-xs font-bold text-black hover:bg-[#d0b06f]/80 transition-colors shadow-[0_0_15px_rgba(208,176,111,0.3)]">Save & Update Log</button>
                  </div>
                </div>
              ) : (
                <div className="text-sm text-white/90 leading-relaxed bg-black/30 p-5 rounded-2xl border border-white/5 whitespace-pre-wrap shadow-inner">
                  {mission.description || <span className="italic text-white/30">No objective description provided.</span>}
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-4 border-t border-white/10">
              <div className="flex-1 bg-white/5 rounded-xl p-3 text-center">
                <span className="block text-[10px] text-white/40 uppercase tracking-widest mb-1">EXP Reward</span>
                <span className="font-bold text-green-400">+{mission.rewardExp}</span>
              </div>
              <div className="flex-1 bg-white/5 rounded-xl p-3 text-center">
                <span className="block text-[10px] text-white/40 uppercase tracking-widest mb-1">RVC Reward</span>
                <span className="font-bold text-[#d0b06f]">+{mission.rewardRVC}</span>
              </div>
            </div>
          </div>
        </div>

        {mission.status === 'in_progress' && (
          <div className="bg-white/5 border border-white/10 rounded-3xl p-6 shrink-0">
            <h3 className="text-xs font-bold tracking-widest text-white/40 uppercase mb-4">Submit Mission</h3>
            <form onSubmit={(e) => { e.preventDefault(); submitBrief(mission.id, submitLink); navigate('/missions') }} className="space-y-3">
              <input 
                type="url" 
                required
                value={submitLink}
                onChange={e => setSubmitLink(e.target.value)}
                placeholder="Google Drive / Doc Link"
                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#d0b06f]"
              />
              <button type="submit" className="w-full py-3 bg-[#d0b06f] hover:bg-[#d0b06f]/80 text-black text-sm font-semibold rounded-xl transition-colors">
                Submit Work for Review
              </button>
            </form>
          </div>
        )}

        {objectiveHistory.length > 0 && (
          <div className="bg-white/5 border border-white/10 rounded-3xl p-6 shrink-0">
            <h3 className="text-xs font-bold tracking-widest text-white/40 uppercase mb-4 flex items-center gap-2">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              Objective History
            </h3>
            <div className="space-y-4">
              {objectiveHistory.map((hist) => (
                <div key={hist.id} className="relative pl-4 border-l-2 border-white/10 pb-4 last:pb-0 last:border-0">
                  <div className="absolute w-2 h-2 bg-[#d0b06f] rounded-full -left-[5px] top-1"></div>
                  <div className="text-[10px] text-white/40 mb-1">
                    Changed by {hist.employee_profiles?.name} on {new Date(hist.created_at).toLocaleDateString()}
                  </div>
                  <div className="text-xs text-white/60 line-through opacity-70">
                    {hist.old_description}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>

      {/* RIGHT PANEL: CHAT FORUM */}
      <div className="w-full lg:flex-1 min-h-[500px] lg:min-h-0 bg-white/5 border border-white/10 rounded-3xl flex flex-col overflow-hidden relative shadow-2xl shrink-0">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 blur-3xl rounded-full"></div>
        <div className="absolute top-0 left-0 w-full h-1 bg-linear-to-r from-transparent via-[#d0b06f] to-transparent opacity-30"></div>
        
        <div className="h-16 border-b border-white/10 flex items-center px-6 shrink-0 bg-[#050607]/80 backdrop-blur-md">
          <h2 className="text-sm font-semibold text-white">Mission Forum</h2>
          <span className="ml-3 text-[10px] text-green-400 bg-green-400/10 px-2 py-1 rounded-full animate-pulse">Live</span>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {isLoading ? (
            <p className="text-center text-white/30 text-sm">Loading forum...</p>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-white/30">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className="mb-4 opacity-50"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
              <p>No messages yet. Start discussing this mission!</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.sender_id === profile?.id
              const posTitle = msg.employee_profiles?.job_positions?.title || 'Member'
              return (
                <div key={msg.id} className={`flex gap-3 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                  {!isMine && (
                    <div className="w-8 h-8 rounded-full bg-[#d0b06f]/20 flex items-center justify-center text-[#d0b06f] shrink-0 overflow-hidden font-bold text-xs mt-1">
                      {msg.employee_profiles?.avatar_url ? <img src={msg.employee_profiles.avatar_url} className="w-full h-full object-cover" alt="" /> : msg.employee_profiles?.name.charAt(0)}
                    </div>
                  )}
                  <div className={`max-w-[75%] ${isMine ? 'text-right' : 'text-left'}`}>
                    {!isMine && (
                      <div className="flex items-baseline gap-2 mb-1">
                        <span className="text-xs font-semibold text-white/80">{msg.employee_profiles?.name}</span>
                        <span className="text-[9px] text-[#d0b06f] uppercase tracking-widest">{posTitle}</span>
                      </div>
                    )}
                    
                    <div className={`inline-block rounded-2xl px-4 py-2.5 text-sm ${
                      isMine 
                        ? 'bg-[#d0b06f] text-black rounded-tr-sm' 
                        : 'bg-white/10 text-white rounded-tl-sm border border-white/5'
                    }`}>
                      {msg.image_url && (
                        <div className="mb-2 -mx-2 -mt-1 rounded-xl overflow-hidden">
                          <a href={msg.image_url} target="_blank" rel="noreferrer">
                            <img src={msg.image_url} alt="Attachment" className="max-w-full max-h-64 object-cover" />
                          </a>
                        </div>
                      )}
                      {msg.content !== 'Sent an image' && <div className={isMine ? 'text-right' : 'text-left'}>{msg.content}</div>}
                    </div>
                    <div className={`text-[9px] mt-1 ${isMine ? 'text-right' : 'text-left'} text-white/30`}>
                      {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              )
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-4 pr-20 md:pr-4 bg-[#050607] border-t border-white/10 shrink-0">
          {imageFile && (
            <div className="mb-3 px-2 flex items-center justify-between bg-white/5 p-2 rounded-lg border border-white/10">
              <span className="text-xs text-white/70 truncate flex-1">{imageFile.name}</span>
              <button onClick={() => setImageFile(null)} className="text-white/40 hover:text-red-400">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
          )}
          <form onSubmit={handleSendMessage} className="flex gap-2">
            <input 
              type="file" 
              accept="image/*" 
              className="hidden" 
              ref={fileInputRef}
              onChange={e => {
                if (e.target.files && e.target.files[0]) setImageFile(e.target.files[0])
              }}
            />
            <button 
              type="button" 
              onClick={() => fileInputRef.current?.click()}
              className="p-3 bg-white/5 border border-white/10 rounded-xl text-white/50 hover:text-[#d0b06f] hover:border-[#d0b06f]/50 transition-colors"
              title="Attach Image"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>
            </button>
            <input
              type="text"
              value={newMessage}
              onChange={e => setNewMessage(e.target.value)}
              placeholder="Discuss this mission..."
              className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#d0b06f]"
            />
            <button 
              type="submit" 
              disabled={(!newMessage.trim() && !imageFile) || isSending}
              className="p-3 bg-[#d0b06f] hover:bg-[#d0b06f]/80 disabled:opacity-50 text-black font-semibold rounded-xl transition-colors shrink-0 flex items-center justify-center"
              title="Send Message"
            >
              {isSending ? (
                <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
