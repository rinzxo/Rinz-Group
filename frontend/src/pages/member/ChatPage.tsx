import { useState, useEffect, useRef } from 'react'
import { useMember } from '../../context/MemberContext'
import { supabase } from '../../services/supabase'
import { uploadToCloudinary } from '../../services/cloudinary'
import { VerifiedBadge } from '../../components/VerifiedBadge'
import { useUI } from '../../context/UIContext'

type Message = {
  id: string
  sender_id: string
  receiver_id: string
  content: string
  image_url?: string | null
  is_read: boolean
  created_at: string
}

type User = {
  id: string
  name: string
  avatar_url: string | null
  position_title?: string
  is_approved: boolean
  is_online?: boolean
}

export function ChatPage() {
  const { profile } = useMember()
  const { showAlert } = useUI()
  const [users, setUsers] = useState<User[]>([])
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [isSending, setIsSending] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetchUsers()
  }, [])

  useEffect(() => {
    if (selectedUserId && profile) {
      fetchMessages(selectedUserId)
      
      // Subscribe to new messages
      const channel = supabase
        .channel(`chat_${profile.id}_${selectedUserId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'direct_messages',
            filter: `sender_id=eq.${selectedUserId}`, // Only listen to messages from the selected user
          },
          (payload) => {
            const newMsg = payload.new as Message
            if (newMsg.receiver_id === profile.id) {
              setMessages((prev) => [...prev, newMsg])
              markAsRead(newMsg.id)
            }
          }
        )
        .subscribe()

      return () => {
        supabase.removeChannel(channel)
      }
    }
  }, [selectedUserId, profile])

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const fetchUsers = async () => {
    if (!profile) return
    setIsLoading(true)
    const { data } = await supabase
      .from('employee_profiles')
      .select('id, name, avatar_url, is_approved, job_positions(title)')
      .neq('id', profile.id) // Exclude self
      .order('name')
    
    if (data) {
      setUsers(data.map(u => {
        const pos = Array.isArray(u.job_positions) ? u.job_positions[0] : u.job_positions
        return {
          id: u.id,
          name: u.name,
          avatar_url: u.avatar_url,
          is_approved: u.is_approved,
          position_title: (pos as any)?.title
        }
      }))
    }
    setIsLoading(false)
  }

  const fetchMessages = async (otherUserId: string) => {
    if (!profile) return
    
    // Fetch conversation between me and otherUserId
    const { data } = await supabase
      .from('direct_messages')
      .select('*')
      .or(`and(sender_id.eq.${profile.id},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${profile.id})`)
      .order('created_at', { ascending: true })

    if (data) {
      setMessages(data)
      
      // Mark received messages as read
      const unreadIds = data.filter(m => m.receiver_id === profile.id && !m.is_read).map(m => m.id)
      if (unreadIds.length > 0) {
        await supabase.from('direct_messages').update({ is_read: true }).in('id', unreadIds)
      }
    }
  }

  const markAsRead = async (messageId: string) => {
    await supabase.from('direct_messages').update({ is_read: true }).eq('id', messageId)
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if ((!newMessage.trim() && !imageFile) || !selectedUserId || !profile || isSending) return

    setIsSending(true)
    const msg = newMessage.trim()
    
    // Clear inputs immediately for better UX
    setNewMessage('')
    const fileToSend = imageFile
    setImageFile(null)

    // Optimistic UI update (without image preview for simplicity, though we could add one)
    const tempId = 'temp-' + Date.now()
    const optimisticMsg: Message = {
      id: tempId,
      sender_id: profile.id,
      receiver_id: selectedUserId,
      content: msg,
      image_url: fileToSend ? URL.createObjectURL(fileToSend) : null,
      is_read: false,
      created_at: new Date().toISOString()
    }
    setMessages(prev => [...prev, optimisticMsg])

    try {
      let uploadedImageUrl = null
      if (fileToSend) {
        uploadedImageUrl = await uploadToCloudinary(fileToSend)
      }

      const { error } = await supabase.from('direct_messages').insert([{
        sender_id: profile.id,
        receiver_id: selectedUserId,
        content: msg || 'Sent an image',
        image_url: uploadedImageUrl
      }])

      if (error) throw error
    } catch (error: any) {
      await showAlert('Failed to send message: ' + error.message, 'Error')
      setMessages(prev => prev.filter(m => m.id !== tempId)) // Revert if fail
    } finally {
      setIsSending(false)
      fetchMessages(selectedUserId)
    }
  }

  const selectedUser = users.find(u => u.id === selectedUserId)

  return (
    <div className="h-[calc(100vh-8rem)] md:h-[calc(100vh-6rem)] bg-white/5 border border-white/10 rounded-3xl flex overflow-hidden">
      {/* Sidebar: User List */}
      <div className={`${selectedUser ? 'hidden md:flex' : 'flex'} w-full md:w-1/3 md:min-w-[280px] md:max-w-sm border-r border-white/10 flex-col bg-[#050607]`}>
        <div className="p-4 border-b border-white/10 shrink-0">
          <h2 className="font-(--font-display) text-xl text-white">Messages</h2>
          <div className="mt-4 relative">
            <input 
              type="text" 
              placeholder="Search people..." 
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-[#d0b06f]"
            />
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {isLoading ? (
            <p className="p-4 text-sm text-white/40 text-center">Loading...</p>
          ) : (
            users.map(user => (
              <button
                key={user.id}
                onClick={() => setSelectedUserId(user.id)}
                className={`w-full flex items-center gap-3 p-3 rounded-xl transition-colors ${selectedUserId === user.id ? 'bg-[#d0b06f]/20' : 'hover:bg-white/5'}`}
              >
                <div className="w-10 h-10 rounded-full bg-[#d0b06f]/20 flex items-center justify-center text-[#d0b06f] shrink-0 overflow-hidden font-bold">
                  {user.avatar_url ? <img src={user.avatar_url} className="w-full h-full object-cover" alt="" /> : user.name.charAt(0)}
                </div>
                <div className="flex-1 text-left min-w-0">
                  <h3 className="text-sm font-semibold text-white truncate flex items-center gap-1">
                    {user.name}
                    {user.is_approved && <VerifiedBadge className="w-3.5 h-3.5 shrink-0" />}
                  </h3>
                  <p className="text-xs text-white/50 truncate">{user.position_title || 'Unassigned'}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      {selectedUser ? (
        <div className="flex-1 flex flex-col bg-black/20 relative w-full max-w-full">
          <div className="absolute top-0 left-0 w-full h-1 bg-linear-to-r from-transparent via-[#d0b06f] to-transparent opacity-30"></div>
          
          <div className="h-16 border-b border-white/10 flex items-center px-4 md:px-6 shrink-0 bg-[#050607]/80 backdrop-blur-md gap-3 md:gap-4">
            <button 
              onClick={() => setSelectedUserId(null)}
              className="md:hidden text-white/60 hover:text-white p-1"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
            </button>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-[#d0b06f]/20 flex items-center justify-center text-[#d0b06f] shrink-0 overflow-hidden font-bold text-xs">
                {selectedUser.avatar_url ? <img src={selectedUser.avatar_url} className="w-full h-full object-cover" alt="" /> : selectedUser.name.charAt(0)}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-1">
                  {selectedUser.name}
                  {selectedUser.is_approved && <VerifiedBadge className="w-4 h-4" />}
                </h3>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.map((msg, idx) => {
              const isMine = msg.sender_id === profile?.id
              return (
                <div key={msg.id || idx} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[70%] rounded-2xl px-4 py-2.5 text-sm ${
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
                    {msg.content !== 'Sent an image' && <div>{msg.content}</div>}
                    <div className={`text-[9px] mt-1 text-right ${isMine ? 'text-black/60' : 'text-white/40'}`}>
                      {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              )
            })}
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
                  if (e.target.files && e.target.files[0]) {
                    setImageFile(e.target.files[0])
                  }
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
                placeholder="Type a message..."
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
      ) : (
        <div className="hidden md:flex flex-1 flex-col items-center justify-center bg-black/20 text-white/40">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className="mb-4 opacity-50">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
          </svg>
          <p>Select a conversation to start chatting</p>
        </div>
      )}
    </div>
  )
}
