import { useState, useRef, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import { useMember } from '../context/MemberContext'
import { supabase } from '../services/supabase'

type Message = {
  role: 'user' | 'model'
  content: string
}

export function AiAssistant() {
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', content: 'Halo! Saya NoaH, asisten virtual Rinz Group. Ada yang bisa saya bantu terkait tugas, misi, atau informasi perusahaan hari ini?' }
  ])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  
  const { profile, briefs, guides, calendarEvents, addCalendarEvent, allPositions, addGuide } = useMember()
  const [globalContext, setGlobalContext] = useState<any>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages, isOpen])

  useEffect(() => {
    if (isOpen && !globalContext) {
      const fetchGlobalData = async () => {
        try {
          const { data: tx } = await supabase.from('treasury_transactions').select('transaction_type, amount_rvc')
          let balance = 0
          if (tx) {
            balance = tx.reduce((sum, t) => t.transaction_type === 'INCOME' ? sum + t.amount_rvc : sum - t.amount_rvc, 0)
          }

          const { data: positions } = await supabase.from('job_positions').select('*')
          const { data: missions } = await supabase.from('job_briefs').select('*').in('status', ['available', 'in_progress', 'pending_review'])

          setGlobalContext({
            treasuryBalance: balance,
            globalPositions: positions || [],
            globalMissions: missions || []
          })
        } catch (e) {
          console.error("Failed to fetch global context", e)
        }
      }
      fetchGlobalData()
    }
  }, [isOpen, globalContext])

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || isLoading) return

    const userMsg = input.trim()
    setInput('')
    setMessages(prev => [...prev, { role: 'user', content: userMsg }])
    setIsLoading(true)

    try {
      const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';
      const response = await fetch(`${apiUrl}/assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsg,
          history: messages.slice(1), // exclude the first greeting
          context: profile ? {
            name: profile.name,
            appRole: profile.appRole,
            exp: profile.currentExp,
            balanceIdr: profile.balanceIdr,
            position: profile.position?.title,
            category: profile.position?.category,
            availablePositions: allPositions,
            missions: briefs.map(b => ({
              title: b.title,
              status: b.status,
              rewardExp: b.rewardExp,
              rewardIdr: b.rewardIdr,
              deadline: b.deadline
            })),
            events: calendarEvents.map(e => ({
              title: e.title,
              date: e.event_date
            })),
            guides: guides.map(g => ({
              title: g.title,
              content: g.content
            })),
            treasuryBalance: globalContext?.treasuryBalance,
            globalPositions: globalContext?.globalPositions,
            globalMissions: globalContext?.globalMissions
          } : null
        })
      })

      if (!response.ok) throw new Error('Network response was not ok')
      
      const data = await response.json()
      let replyText = data.reply

      // Parse for AI actions
      const actionRegex = /```action\s*(\{[\s\S]*?\})\s*```/
      const match = replyText.match(actionRegex)
      let actionObj = null
      if (match && match[1]) {
        try {
          actionObj = JSON.parse(match[1])
          replyText = replyText.replace(actionRegex, '').trim()
        } catch(e) {
          console.error("Failed to parse action JSON:", e)
        }
      }

      setMessages(prev => [...prev, { role: 'model', content: replyText }])

      // Execute action
      if (actionObj) {
        if (actionObj.type === 'CREATE_AGENDA') {
          try {
            await addCalendarEvent({
              title: actionObj.payload.title,
              description: actionObj.payload.description || '',
              event_date: actionObj.payload.event_date
            })
            setMessages(prev => [...prev, { role: 'model', content: '✅ *Jadwal berhasil ditambahkan ke kalender Anda oleh sistem.*' }])
          } catch (err: any) {
            setMessages(prev => [...prev, { role: 'model', content: `❌ *Gagal menambahkan jadwal: ${err.message || 'Error internal'}*` }])
          }
        } else if (actionObj.type === 'CREATE_GUIDE') {
          try {
            await addGuide(
              actionObj.payload.position_id,
              actionObj.payload.title,
              actionObj.payload.content
            )
            setMessages(prev => [...prev, { role: 'model', content: '✅ *Panduan Jabatan berhasil dibuat dan dipublikasikan.*' }])
          } catch (err: any) {
            setMessages(prev => [...prev, { role: 'model', content: `❌ *Gagal membuat panduan: ${err.message || 'Error internal'}*` }])
          }
        }
      }
    } catch (error) {
      console.error('Error fetching AI response:', error)
      setMessages(prev => [...prev, { role: 'model', content: 'Maaf, sepertinya saya sedang mengalami gangguan koneksi ke server.' }])
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      {/* Floating Toggle Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-linear-to-r from-[#d0b06f] to-[#b39556] text-black shadow-[0_0_20px_rgba(208,176,111,0.4)] transition-transform hover:scale-110 active:scale-95"
      >
        {isOpen ? (
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23-.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.792 0-5.484-.14-8.135-.411-1.718-.293-2.3-2.379-1.067-3.61L5 14.5" />
          </svg>
        )}
      </button>

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-24 right-6 z-50 flex h-[500px] w-[350px] sm:w-[400px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0a0a0a] shadow-2xl">
          {/* Header */}
          <div className="flex items-center gap-3 border-b border-white/5 bg-black/60 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d0b06f]/20 text-[#d0b06f]">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div>
              <h3 className="font-semibold text-white">NoaH</h3>
              <p className="text-[10px] text-green-400">Rinz Group AI Assistant</p>
            </div>
          </div>

          {/* Chat Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div 
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                    msg.role === 'user' 
                      ? 'bg-[#d0b06f] text-black rounded-tr-sm' 
                      : 'bg-white/10 text-white rounded-tl-sm prose prose-invert prose-sm max-w-none'
                  }`}
                  style={{ whiteSpace: msg.role === 'user' ? 'pre-wrap' : 'normal' }}
                >
                  {msg.role === 'model' ? (
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  ) : (
                    msg.content
                  )}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white/10 text-white rounded-2xl rounded-tl-sm px-4 py-3 text-sm flex gap-1 items-center">
                  <span className="w-1.5 h-1.5 bg-white/50 rounded-full animate-bounce"></span>
                  <span className="w-1.5 h-1.5 bg-white/50 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                  <span className="w-1.5 h-1.5 bg-white/50 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <form onSubmit={handleSend} className="border-t border-white/5 bg-black/60 p-3 flex gap-2">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Tanya NoaH..."
              className="flex-1 rounded-xl bg-white/5 px-4 py-2 text-sm text-white outline-none focus:border focus:border-[#d0b06f]/50 placeholder:text-white/30"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d0b06f]/20 text-[#d0b06f] transition-colors hover:bg-[#d0b06f]/30 disabled:opacity-50"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </button>
          </form>
        </div>
      )}
    </>
  )
}
