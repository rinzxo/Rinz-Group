import { useState, useEffect, useRef, useMemo } from 'react'
import { CaretLeft, Paperclip } from '@phosphor-icons/react'
import { useMember } from '../../context/MemberContext'
import { supabase } from '../../services/supabase'
import { uploadToCloudinary } from '../../services/cloudinary'
import { VerifiedBadge } from '../../components/VerifiedBadge'
import { useUI } from '../../context/UIContext'
import { MASTER_GUIDE, ROLE_GUIDES } from '../../data/internalGuides'
import type { ChatChannel, ChannelMessage, Division, DivisionMember } from '../../types/member'

type DirectMessage = {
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
}

type ActivePane =
  | { type: 'channel'; id: string }
  | { type: 'dm'; id: string }
  | null

// Map division slug in Supabase to division label used in internalGuides.ts
const DIVISION_GUIDE_MAP: Record<string, string> = {
  holding: 'Holding',
  marketing: 'Marketing',
  kitaatur: 'KitaAtur',
  kitakupas: 'KitaKupas',
  desainkita: 'DesainKita',
}

const getPositionTitle = (
  pos: { title: string } | { title: string }[] | null | undefined
) => {
  if (!pos) return undefined
  return Array.isArray(pos) ? pos[0]?.title : pos.title
}

export function ChatPage() {
  const { profile, allPositions } = useMember()
  const { showAlert } = useUI()

  const [users, setUsers] = useState<User[]>([])
  const [divisions, setDivisions] = useState<Division[]>([])
  const [divisionMembers, setDivisionMembers] = useState<DivisionMember[]>([])
  const [channels, setChannels] = useState<ChatChannel[]>([])
  const [channelsReady, setChannelsReady] = useState(true)
  const [allowedPositionIds, setAllowedPositionIds] = useState<string[]>([])
  const [accessTableReady, setAccessTableReady] = useState(true)
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({})

  const [searchTerm, setSearchTerm] = useState('')
  const [activePane, setActivePane] = useState<ActivePane>(null)
  const [collapsedDivisions, setCollapsedDivisions] = useState<Record<string, boolean>>({})
  const [showInfoDrawer, setShowInfoDrawer] = useState(false)
  const [showPinnedOnly, setShowPinnedOnly] = useState(false)

  // Channel creation modal
  const [isCreateChannelOpen, setIsCreateChannelOpen] = useState(false)
  const [newChannelName, setNewChannelName] = useState('')
  const [newChannelDesc, setNewChannelDesc] = useState('')
  const [newChannelDivId, setNewChannelDivId] = useState('')
  const [newChannelAnnouncement, setNewChannelAnnouncement] = useState(false)
  const [newChannelPrivate, setNewChannelPrivate] = useState(false)
  const [isCreatingChannel, setIsCreatingChannel] = useState(false)

  // Messages state (shared composer, separate lists)
  const [channelMessages, setChannelMessages] = useState<ChannelMessage[]>([])
  const [dmMessages, setDmMessages] = useState<DirectMessage[]>([])
  const [replyTo, setReplyTo] = useState<ChannelMessage | null>(null)
  const [newMessage, setNewMessage] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [isSending, setIsSending] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const isLeadership =
    !!profile &&
    (profile.appRole === 'holding_admin' ||
      profile.appRole === 'unit_lead' ||
      profile.position?.category === 'C-Suite')

  const activeChannel = useMemo(
    () =>
      activePane?.type === 'channel'
        ? channels.find((c) => c.id === activePane.id) || null
        : null,
    [activePane, channels]
  )

  const activeDivision = useMemo(
    () =>
      activeChannel?.division_id
        ? divisions.find((d) => d.id === activeChannel.division_id) || null
        : null,
    [activeChannel, divisions]
  )

  const selectedUser = useMemo(
    () =>
      activePane?.type === 'dm'
        ? users.find((u) => u.id === activePane.id) || null
        : null,
    [activePane, users]
  )

  const isLeadOfActiveDivision = useMemo(() => {
    if (!profile) return false
    if (isLeadership) return true
    if (!activeDivision) return false
    return divisionMembers.some(
      (m) =>
        m.division_id === activeDivision.id &&
        m.employee_id === profile.id &&
        m.role_in_division === 'lead'
    )
  }, [profile, isLeadership, activeDivision, divisionMembers])

  const canSendInActiveChannel = useMemo(() => {
    if (!activeChannel) return false
    if (!activeChannel.is_announcement) return true
    return isLeadOfActiveDivision
  }, [activeChannel, isLeadOfActiveDivision])

  const activeDivisionGuides = useMemo(() => {
    if (!activeDivision) return []
    const mapped = DIVISION_GUIDE_MAP[activeDivision.slug]
    if (!mapped) return []
    return ROLE_GUIDES.filter((r) => r.division === mapped)
  }, [activeDivision])

  const activeDivisionMemberList = useMemo(() => {
    if (!activeDivision) return []
    return divisionMembers.filter((m) => m.division_id === activeDivision.id)
  }, [activeDivision, divisionMembers])

  const pinnedMessages = useMemo(
    () => channelMessages.filter((m) => m.is_pinned),
    [channelMessages]
  )

  const displayedChannelMessages = showPinnedOnly ? pinnedMessages : channelMessages

  const channelMessageById = useMemo(() => {
    const map = new Map<string, ChannelMessage>()
    channelMessages.forEach((m) => map.set(m.id, m))
    return map
  }, [channelMessages])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isCreateChannelOpen) setIsCreateChannelOpen(false)
        else if (showInfoDrawer) setShowInfoDrawer(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isCreateChannelOpen, showInfoDrawer])

  useEffect(() => {
    if (profile) {
      void fetchInitialData()
    }
  }, [profile?.id])

  // Subscribe to realtime messages for active channel or DM
  useEffect(() => {
    if (!profile || !activePane) return

    setReplyTo(null)
    setShowPinnedOnly(false)

    if (activePane.type === 'channel') {
      const channelId = activePane.id
      void fetchChannelMessages(channelId)
      void fetchAllowedPositions(channelId)

      const channelSub = supabase
        .channel(`room_channel_${channelId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'channel_messages',
            filter: `channel_id=eq.${channelId}`,
          },
          () => {
            void fetchChannelMessages(channelId)
          }
        )
        .subscribe()

      return () => {
        void supabase.removeChannel(channelSub)
      }
    }

    if (activePane.type === 'dm') {
      const otherUserId = activePane.id
      void fetchDmMessages(otherUserId)

      const dmSub = supabase
        .channel(`chat_${profile.id}_${otherUserId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'direct_messages',
            filter: `sender_id=eq.${otherUserId}`,
          },
          (payload) => {
            const newMsg = payload.new as DirectMessage
            if (newMsg.receiver_id === profile.id) {
              setDmMessages((prev) => [...prev, newMsg])
              void supabase.from('direct_messages').update({ is_read: true }).eq('id', newMsg.id)
            }
          }
        )
        .subscribe()

      return () => {
        void supabase.removeChannel(dmSub)
      }
    }
  }, [activePane?.type, activePane?.id, profile?.id])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [channelMessages.length, dmMessages.length, activePane?.id])

  const fetchInitialData = async () => {
    if (!profile) return
    setIsLoading(true)
    setLoadError(null)

    try {
      const [usersRes, divRes, chRes, divMemRes] = await Promise.all([
        supabase
          .from('employee_profiles')
          .select('id, name, avatar_url, is_approved, job_positions(title)')
          .neq('id', profile.id)
          .neq('app_role', 'client')
          .order('name'),
        supabase.from('divisions').select('*').order('order_idx', { ascending: true }),
        supabase.from('chat_channels').select('*').order('order_idx', { ascending: true }),
        supabase
          .from('division_members')
          .select('id, division_id, employee_id, role_in_division, employee_profiles(id, name, avatar_url, is_approved, job_positions(title))'),
      ])

      if (usersRes.error) {
        setLoadError('Gagal memuat daftar tim: ' + usersRes.error.message)
      } else if (usersRes.data) {
        setUsers(
          usersRes.data.map((u) => ({
            id: u.id,
            name: u.name,
            avatar_url: u.avatar_url,
            is_approved: u.is_approved,
            position_title: getPositionTitle(u.job_positions as any),
          }))
        )
      }

      if (divRes.error || chRes.error) {
        setChannelsReady(false)
        setDivisions([])
        setChannels([])
      } else {
        setChannelsReady(true)
        const fetchedDivs = (divRes.data || []) as Division[]
        const fetchedChs = (chRes.data || []) as ChatChannel[]
        setDivisions(fetchedDivs)
        setChannels(fetchedChs)
        if (!activePane && fetchedChs.length > 0 && window.innerWidth >= 768) {
          setActivePane({ type: 'channel', id: fetchedChs[0].id })
        }
        if (!newChannelDivId && fetchedDivs.length > 0) {
          setNewChannelDivId(fetchedDivs[0].id)
        }
      }

      if (divMemRes.data) {
        setDivisionMembers(divMemRes.data as unknown as DivisionMember[])
      }
    } catch (err: any) {
      setLoadError(err?.message || 'Tidak dapat terhubung ke server.')
    } finally {
      setIsLoading(false)
    }
  }

  const fetchChannelMessages = async (channelId: string) => {
    const { data } = await supabase
      .from('channel_messages')
      .select('*, employee_profiles(name, avatar_url, is_approved, job_positions(title))')
      .eq('channel_id', channelId)
      .order('created_at', { ascending: true })
    if (data) setChannelMessages(data as unknown as ChannelMessage[])
  }

  const fetchAllowedPositions = async (channelId: string) => {
    const { data, error } = await supabase
      .from('channel_allowed_positions')
      .select('position_id')
      .eq('channel_id', channelId)
    if (error) {
      setAccessTableReady(false)
      setAllowedPositionIds([])
      return
    }
    setAccessTableReady(true)
    setAllowedPositionIds((data || []).map((row) => row.position_id))
  }

  const handleToggleChannelPrivate = async () => {
    if (!activeChannel) return
    const nextPrivate = !activeChannel.is_private
    setChannels((prev) =>
      prev.map((c) => (c.id === activeChannel.id ? { ...c, is_private: nextPrivate } : c))
    )
    const { error } = await supabase
      .from('chat_channels')
      .update({ is_private: nextPrivate })
      .eq('id', activeChannel.id)
    if (error) {
      await showAlert('Gagal mengubah privasi channel: ' + error.message, 'Error')
      setChannels((prev) =>
        prev.map((c) => (c.id === activeChannel.id ? { ...c, is_private: !nextPrivate } : c))
      )
    }
  }

  const handleToggleAllowedPosition = async (positionId: string) => {
    if (!activeChannel) return
    const isAllowed = allowedPositionIds.includes(positionId)
    const prevIds = allowedPositionIds
    setAllowedPositionIds(
      isAllowed ? prevIds.filter((id) => id !== positionId) : [...prevIds, positionId]
    )

    if (isAllowed) {
      const { error } = await supabase
        .from('channel_allowed_positions')
        .delete()
        .match({ channel_id: activeChannel.id, position_id: positionId })
      if (error) {
        await showAlert('Gagal mencabut akses posisi: ' + error.message, 'Error')
        setAllowedPositionIds(prevIds)
      }
    } else {
      const { error } = await supabase
        .from('channel_allowed_positions')
        .insert([{ channel_id: activeChannel.id, position_id: positionId }])
      if (error) {
        await showAlert('Gagal memberi akses posisi: ' + error.message, 'Error')
        setAllowedPositionIds(prevIds)
      }
    }
  }

  const renderAvatar = (
    url: string | null | undefined,
    name: string,
    size: number,
    className: string
  ) => {
    const showImg = !!url && !failedAvatars[url]
    if (!showImg) {
      return <span aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
    }
    return (
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        className={className}
        onError={() => setFailedAvatars((prev) => ({ ...prev, [url]: true }))}
      />
    )
  }

  const fetchDmMessages = async (otherUserId: string) => {
    if (!profile) return
    const { data } = await supabase
      .from('direct_messages')
      .select('*')
      .or(
        `and(sender_id.eq.${profile.id},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${profile.id})`
      )
      .order('created_at', { ascending: true })

    if (data) {
      setDmMessages(data)
      const unreadIds = data
        .filter((m) => m.receiver_id === profile.id && !m.is_read)
        .map((m) => m.id)
      if (unreadIds.length > 0) {
        await supabase.from('direct_messages').update({ is_read: true }).in('id', unreadIds)
      }
    }
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if ((!newMessage.trim() && !imageFile) || !activePane || !profile || isSending) return

    setIsSending(true)
    const msg = newMessage.trim()
    const fileToSend = imageFile
    const currentReply = replyTo
    setNewMessage('')
    setImageFile(null)
    setReplyTo(null)

    try {
      let uploadedImageUrl: string | null = null
      if (fileToSend) {
        uploadedImageUrl = await uploadToCloudinary(fileToSend)
      }

      if (activePane.type === 'channel') {
        const { error } = await supabase.from('channel_messages').insert([
          {
            channel_id: activePane.id,
            sender_id: profile.id,
            content: msg || 'Sent an image',
            image_url: uploadedImageUrl,
            reply_to_id: currentReply?.id || null,
          },
        ])
        if (error) throw error
        await fetchChannelMessages(activePane.id)
      } else {
        const { error } = await supabase.from('direct_messages').insert([
          {
            sender_id: profile.id,
            receiver_id: activePane.id,
            content: msg || 'Sent an image',
            image_url: uploadedImageUrl,
          },
        ])
        if (error) throw error
        await fetchDmMessages(activePane.id)
      }
    } catch (error: any) {
      await showAlert('Gagal mengirim pesan: ' + error.message, 'Error')
      setNewMessage(msg)
    } finally {
      setIsSending(false)
    }
  }

  const handleTogglePin = async (message: ChannelMessage) => {
    const nextPinned = !message.is_pinned
    setChannelMessages((prev) =>
      prev.map((m) => (m.id === message.id ? { ...m, is_pinned: nextPinned } : m))
    )
    const { error } = await supabase
      .from('channel_messages')
      .update({ is_pinned: nextPinned })
      .eq('id', message.id)
    if (error) {
      await showAlert('Gagal memperbarui pin: ' + error.message, 'Error')
      setChannelMessages((prev) =>
        prev.map((m) => (m.id === message.id ? { ...m, is_pinned: !nextPinned } : m))
      )
    }
  }

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile || !newChannelName.trim()) return

    const slug = newChannelName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')

    if (!slug) return

    setIsCreatingChannel(true)
    try {
      const { data, error } = await supabase
        .from('chat_channels')
        .insert([
          {
            division_id: newChannelDivId || null,
            slug,
            name: slug,
            description: newChannelDesc.trim(),
            is_announcement: newChannelAnnouncement,
            is_private: newChannelPrivate,
            created_by: profile.id,
            order_idx: channels.filter((c) => c.division_id === newChannelDivId).length + 1,
          },
        ])
        .select()
        .single()

      if (error) throw error
      if (data) {
        const created = data as ChatChannel
        setChannels((prev) => [...prev, created])
        setActivePane({ type: 'channel', id: created.id })
      }
      setIsCreateChannelOpen(false)
      setNewChannelName('')
      setNewChannelDesc('')
      setNewChannelAnnouncement(false)
      setNewChannelPrivate(false)
    } catch (error: any) {
      await showAlert('Gagal membuat channel: ' + error.message, 'Error')
    } finally {
      setIsCreatingChannel(false)
    }
  }

  const q = searchTerm.trim().toLowerCase()

  const filteredChannels = useMemo(
    () =>
      !q
        ? channels
        : channels.filter((c) => `${c.name} ${c.description}`.toLowerCase().includes(q)),
    [channels, q]
  )

  const filteredUsers = useMemo(
    () =>
      !q
        ? users
        : users.filter((u) => `${u.name} ${u.position_title || ''}`.toLowerCase().includes(q)),
    [users, q]
  )

  const hasOpenPane = !!activeChannel || !!selectedUser

  return (
    <div
      style={{ height: 'calc(100dvh - 9.75rem)', minHeight: '420px' }}
      className="mx-auto flex w-full max-w-[1440px] overflow-hidden rounded-xl border border-[#0B0B0D]/12 bg-white text-[#0B0B0D] md:!h-[calc(100vh-8rem)]"
    >
      {/* LEFT SIDEBAR: CHANNELS (by Division) + DIRECT MESSAGES */}
      <aside
        className={`${hasOpenPane ? 'hidden md:flex' : 'flex'} w-full flex-col border-r border-[#0B0B0D]/10 bg-[#F6F6F5] md:w-76 md:shrink-0`}
      >
        <div className="shrink-0 border-b border-[#0B0B0D]/10 p-4">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-lg font-bold tracking-tight text-[#0B0B0D]">Diskusi Tim</h1>
            {channelsReady && (
              <button
                type="button"
                onClick={() => setIsCreateChannelOpen(true)}
                className="min-h-[38px] rounded-lg bg-[#0B0B0D] px-3 text-xs font-bold text-white transition-colors hover:bg-[#27272A]"
              >
                + Channel
              </button>
            )}
          </div>
          <div className="mt-3">
            <label htmlFor="chat-search-input" className="sr-only">
              Cari channel atau anggota tim
            </label>
            <input
              id="chat-search-input"
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari #channel atau anggota..."
              className="min-h-[40px] w-full rounded-lg border border-[#0B0B0D]/15 bg-white px-3 text-xs text-[#0B0B0D] placeholder:text-[#4B4B52] focus:border-[#1E40AF]"
            />
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-3">
          {isLoading ? (
            <p className="p-4 text-center text-xs text-[#4B4B52]">Memuat ruang diskusi...</p>
          ) : loadError ? (
            <div className="rounded-lg border border-[#991B1B]/25 bg-white p-3.5 text-xs text-[#991B1B]">
              <p className="font-semibold">{loadError}</p>
              <button
                type="button"
                onClick={() => void fetchInitialData()}
                className="mt-2.5 min-h-[36px] rounded-md bg-[#0B0B0D] px-3 text-xs font-bold text-white"
              >
                Coba Lagi
              </button>
            </div>
          ) : (
            <>
              {/* DIVISIONS & CHANNELS */}
              <section>
                <p className="mb-2 px-2 text-[11px] font-semibold text-[#4B4B52]">
                  Channel Divisi
                </p>
                {!channelsReady ? (
                  <div className="rounded-lg border border-dashed border-[#0B0B0D]/25 bg-white p-3 text-xs text-[#4B4B52]">
                    Tabel channel belum dibuat di Supabase. Jalankan{' '}
                    <code className="font-mono text-[11px] font-semibold text-[#0B0B0D]">
                      supabase_divisions_and_channels.sql
                    </code>{' '}
                    untuk mengaktifkan ruang diskusi divisi.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {divisions.map((div) => {
                      const divChannels = filteredChannels.filter(
                        (c) => c.division_id === div.id
                      )
                      if (divChannels.length === 0) return null
                      const isCollapsed = !!collapsedDivisions[div.id] && !q

                      return (
                        <div key={div.id}>
                          <button
                            type="button"
                            aria-expanded={!isCollapsed}
                            onClick={() =>
                              setCollapsedDivisions((prev) => ({
                                ...prev,
                                [div.id]: !prev[div.id],
                              }))
                            }
                            className="mb-1 flex min-h-[32px] w-full items-center justify-between rounded-md px-2 py-1 text-left text-[11px] font-bold uppercase tracking-wide text-[#4B4B52] transition-colors hover:bg-[#ECECEA] hover:text-[#0B0B0D]"
                          >
                            <span className="truncate">{div.name}</span>
                            <span aria-hidden="true" className="text-xs font-bold">
                              {isCollapsed ? '+' : '−'}
                            </span>
                          </button>

                          {!isCollapsed && (
                            <div className="space-y-0.5">
                              {divChannels.map((ch) => {
                                const isSelected =
                                  activePane?.type === 'channel' && activePane.id === ch.id
                                return (
                                  <button
                                    key={ch.id}
                                    type="button"
                                    aria-current={isSelected ? 'true' : undefined}
                                    onClick={() =>
                                      setActivePane({ type: 'channel', id: ch.id })
                                    }
                                    className={`flex min-h-[38px] w-full items-center gap-2 rounded-lg border-l-2 px-2.5 py-1.5 text-left text-xs font-semibold transition-colors ${
                                      isSelected
                                        ? 'border-[#1E40AF] bg-white text-[#0B0B0D]'
                                        : 'border-transparent text-[#27272A] hover:bg-[#ECECEA]'
                                    }`}
                                  >
                                    <span
                                      className={`font-mono text-sm leading-none ${
                                        isSelected ? 'text-[#1E40AF]' : 'text-[#4B4B52]'
                                      }`}
                                      aria-hidden="true"
                                    >
                                      {ch.is_announcement ? '!' : '#'}
                                    </span>
                                    <span className="truncate">{ch.name}</span>
                                    {ch.is_private && (
                                      <span className="ml-auto rounded border border-[#0B0B0D]/15 bg-[#F6F6F5] px-1.5 py-0.5 text-[10px] font-bold text-[#4B4B52]">
                                        Privat
                                      </span>
                                    )}
                                    {!ch.is_private && ch.is_announcement && (
                                      <span className="ml-auto rounded border border-[#1E40AF]/25 bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-bold text-[#1E40AF]">
                                        Info
                                      </span>
                                    )}
                                  </button>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>

              {/* DIRECT MESSAGES */}
              <section className="border-t border-[#0B0B0D]/10 pt-4">
                <p className="mb-2 px-2 text-[11px] font-semibold text-[#4B4B52]">
                  Direct Messages
                </p>
                {filteredUsers.length === 0 ? (
                  <p className="px-2 py-2 text-xs text-[#4B4B52]">Tidak ada anggota ditemukan.</p>
                ) : (
                  <div className="space-y-1">
                    {filteredUsers.map((user) => {
                      const isSelected =
                        activePane?.type === 'dm' && activePane.id === user.id
                      return (
                        <button
                          key={user.id}
                          type="button"
                          aria-current={isSelected ? 'true' : undefined}
                          onClick={() => setActivePane({ type: 'dm', id: user.id })}
                          className={`flex min-h-[48px] w-full items-center gap-2.5 rounded-lg border-l-2 p-2 text-left transition-colors ${
                            isSelected
                              ? 'border-[#1E40AF] bg-white text-[#0B0B0D]'
                              : 'border-transparent text-[#0B0B0D] hover:bg-[#ECECEA]'
                          }`}
                        >
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#0B0B0D] text-xs font-bold text-white">
                            {renderAvatar(user.avatar_url, user.name, 32, 'h-full w-full object-cover')}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1 truncate text-xs font-bold">
                              {user.name}
                              {user.is_approved && (
                                <VerifiedBadge className="h-3.5 w-3.5 shrink-0" />
                              )}
                            </p>
                            <p className="truncate text-[11px] text-[#4B4B52]">
                              {user.position_title || 'Member'}
                            </p>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </aside>

      {/* MAIN AREA: CHANNEL OR DM */}
      {activeChannel ? (
        <div className="flex min-w-0 flex-1 bg-white">
          <div className="flex min-w-0 flex-1 flex-col">
            {/* Channel Header */}
            <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#0B0B0D]/10 bg-white px-4 md:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  aria-label="Kembali ke daftar channel"
                  onClick={() => setActivePane(null)}
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#0B0B0D]/15 text-[#0B0B0D] hover:bg-[#F6F6F5] md:hidden"
                >
                  <CaretLeft size={18} weight="bold" aria-hidden="true" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-base font-bold text-[#1E40AF]">
                      {activeChannel.is_announcement ? '!' : '#'}
                    </span>
                    <h2 className="truncate text-sm font-bold text-[#0B0B0D]">
                      {activeChannel.name}
                    </h2>
                    {activeDivision && (
                      <span className="hidden rounded bg-[#F6F6F5] px-2 py-0.5 text-[11px] font-semibold text-[#4B4B52] sm:inline-block">
                        {activeDivision.name}
                      </span>
                    )}
                  </div>
                  {activeChannel.description && (
                    <p className="truncate text-xs text-[#4B4B52]">
                      {activeChannel.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {pinnedMessages.length > 0 && (
                  <button
                    type="button"
                    aria-pressed={showPinnedOnly}
                    onClick={() => setShowPinnedOnly((prev) => !prev)}
                    className={`min-h-[38px] rounded-lg px-3 text-xs font-bold transition-colors ${
                      showPinnedOnly
                        ? 'bg-[#1E40AF] text-white'
                        : 'border border-[#0B0B0D]/18 bg-white text-[#0B0B0D] hover:bg-[#F6F6F5]'
                    }`}
                  >
                    Pin ({pinnedMessages.length})
                  </button>
                )}
                <button
                  type="button"
                  aria-pressed={showInfoDrawer}
                  onClick={() => setShowInfoDrawer((prev) => !prev)}
                  className={`min-h-[38px] rounded-lg px-3 text-xs font-bold transition-colors ${
                    showInfoDrawer
                      ? 'bg-[#0B0B0D] text-white'
                      : 'border border-[#0B0B0D]/18 bg-white text-[#0B0B0D] hover:bg-[#F6F6F5]'
                  }`}
                >
                  Info Divisi
                </button>
              </div>
            </header>

            {/* Messages List */}
            <div className="flex-1 space-y-1 overflow-y-auto px-3 py-4 md:px-5">
              {displayedChannelMessages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                  <p className="text-sm font-bold text-[#0B0B0D]">
                    {showPinnedOnly
                      ? 'Belum ada pesan yang di-pin.'
                      : `Selamat datang di #${activeChannel.name}`}
                  </p>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#4B4B52]">
                    {showPinnedOnly
                      ? 'Pin brief, keputusan rapat, atau tautan penting agar mudah ditemukan tim.'
                      : activeChannel.description ||
                        'Mulai diskusi divisi, bagikan progres, atau lampirkan referensi di sini.'}
                  </p>
                </div>
              ) : (
                displayedChannelMessages.map((msg) => {
                  const isMine = msg.sender_id === profile?.id
                  const senderName = msg.employee_profiles?.name || 'Member'
                  const senderTitle = getPositionTitle(msg.employee_profiles?.job_positions)
                  const parentMsg = msg.reply_to_id
                    ? channelMessageById.get(msg.reply_to_id)
                    : undefined

                  return (
                    <div
                      key={msg.id}
                      className={`group flex gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-[#F6F6F5] ${
                        msg.is_pinned ? 'border-l-2 border-[#1E40AF] bg-[#EFF6FF]/45' : ''
                      }`}
                    >
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#0B0B0D] text-xs font-bold text-white">
                        {renderAvatar(
                          msg.employee_profiles?.avatar_url,
                          senderName,
                          36,
                          'h-full w-full object-cover'
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="flex items-center gap-1 text-xs font-bold text-[#0B0B0D]">
                            {senderName}
                            {msg.employee_profiles?.is_approved && (
                              <VerifiedBadge className="h-3.5 w-3.5" />
                            )}
                          </span>
                          {senderTitle && (
                            <span className="rounded bg-[#F6F6F5] px-1.5 py-0.5 text-[11px] font-medium text-[#4B4B52]">
                              {senderTitle}
                            </span>
                          )}
                          <span className="text-[11px] text-[#4B4B52]">
                            {new Date(msg.created_at).toLocaleString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {msg.is_pinned && (
                            <span className="rounded bg-[#1E40AF] px-1.5 py-0.5 text-[10px] font-bold text-white">
                              Pin
                            </span>
                          )}
                        </div>

                        {parentMsg && (
                          <div className="mt-1.5 rounded-md border-l-2 border-[#0B0B0D]/30 bg-[#F6F6F5] px-2.5 py-1 text-xs text-[#4B4B52]">
                            <span className="font-bold text-[#0B0B0D]">
                              {parentMsg.employee_profiles?.name || 'Member'}:{' '}
                            </span>
                            <span className="line-clamp-1">{parentMsg.content}</span>
                          </div>
                        )}

                        {msg.image_url && (
                          <div className="mt-2 overflow-hidden rounded-lg border border-[#0B0B0D]/12">
                            <a href={msg.image_url} target="_blank" rel="noreferrer">
                              <img
                                src={msg.image_url}
                                alt="Lampiran gambar"
                                width={480}
                                height={320}
                                className="max-h-72 w-auto max-w-full object-cover"
                              />
                            </a>
                          </div>
                        )}

                        {msg.content !== 'Sent an image' && (
                          <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#18181B]">
                            {msg.content}
                          </p>
                        )}

                        <div className="mt-1 flex items-center gap-4 text-[11px] font-semibold text-[#4B4B52] opacity-100 md:opacity-0 md:group-hover:opacity-100">
                          {canSendInActiveChannel && (
                            <button
                              type="button"
                              onClick={() => setReplyTo(msg)}
                              className="hover:text-[#0B0B0D] hover:underline"
                            >
                              Balas
                            </button>
                          )}
                          {(isLeadOfActiveDivision || isMine) && (
                            <button
                              type="button"
                              onClick={() => void handleTogglePin(msg)}
                              className="hover:text-[#1E40AF] hover:underline"
                            >
                              {msg.is_pinned ? 'Lepas Pin' : 'Pin'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <div className="shrink-0 border-t border-[#0B0B0D]/10 bg-white p-3.5 md:p-4">
              {canSendInActiveChannel ? (
                <>
                  {replyTo && (
                    <div className="mb-2 flex items-center justify-between rounded-lg bg-[#F6F6F5] px-3 py-2 text-xs text-[#0B0B0D]">
                      <span className="truncate">
                        Membalas <strong>{replyTo.employee_profiles?.name || 'Member'}</strong>:{' '}
                        {replyTo.content}
                      </span>
                      <button
                        type="button"
                        onClick={() => setReplyTo(null)}
                        className="ml-2 font-bold text-[#4B4B52] hover:text-[#0B0B0D]"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                  {imageFile && (
                    <div className="mb-2 flex items-center justify-between rounded-lg bg-[#F6F6F5] px-3 py-2 text-xs text-[#0B0B0D]">
                      <span className="truncate">{imageFile.name}</span>
                      <button
                        type="button"
                        onClick={() => setImageFile(null)}
                        className="ml-2 font-bold text-[#4B4B52] hover:text-[#0B0B0D]"
                      >
                        Hapus
                      </button>
                    </div>
                  )}
                  <form onSubmit={handleSendMessage} className="flex gap-2">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      ref={fileInputRef}
                      onChange={(e) => {
                        if (e.target.files?.[0]) setImageFile(e.target.files[0])
                      }}
                    />
                    <button
                      type="button"
                      aria-label="Lampirkan gambar"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#0B0B0D]/18 bg-white text-[#0B0B0D] transition-colors hover:bg-[#0B0B0D] hover:text-white"
                    >
                      <Paperclip size={18} weight="regular" aria-hidden="true" />
                    </button>
                    <label htmlFor="channel-message-input" className="sr-only">
                      Tulis pesan channel
                    </label>
                    <input
                      id="channel-message-input"
                      type="text"
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      placeholder={`Pesan ke #${activeChannel.name}...`}
                      className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 py-2 text-sm text-[#0B0B0D] placeholder:text-[#4B4B52] focus:border-[#1E40AF] focus:bg-white"
                    />
                    <button
                      type="submit"
                      disabled={(!newMessage.trim() && !imageFile) || isSending}
                      className="min-h-[44px] shrink-0 rounded-lg bg-[#0B0B0D] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#27272A] disabled:opacity-45 sm:px-5"
                    >
                      {isSending ? '...' : 'Kirim'}
                    </button>
                  </form>
                </>
              ) : (
                <div className="rounded-lg bg-[#F6F6F5] px-4 py-3 text-center text-xs font-semibold text-[#4B4B52]">
                  Channel pengumuman ini hanya bisa dikirim oleh pimpinan / lead divisi.
                </div>
              )}
            </div>
          </div>

          {/* RIGHT DRAWER: INFO DIVISI & JALUR KOORDINASI (/guide) */}
          {showInfoDrawer && (
            <aside className="fixed inset-y-0 right-0 z-40 flex w-80 max-w-full flex-col border-l border-[#0B0B0D]/12 bg-[#F6F6F5] shadow-lg lg:static lg:shadow-none">
              <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#0B0B0D]/10 bg-white px-5">
                <h3 className="text-sm font-bold text-[#0B0B0D]">
                  {activeDivision ? activeDivision.name : 'Info Channel'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowInfoDrawer(false)}
                  className="min-h-[36px] rounded-md px-2 text-xs font-bold text-[#4B4B52] hover:bg-[#F6F6F5] hover:text-[#0B0B0D]"
                >
                  Tutup
                </button>
              </div>
              <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
                {activeDivision && (
                  <p className="leading-relaxed text-[#27272A]">{activeDivision.description}</p>
                )}

                {isLeadOfActiveDivision && (
                  <div className="space-y-3 rounded-lg border border-[#0B0B0D]/12 bg-white p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold text-[#0B0B0D]">Akses Channel</p>
                        <p className="text-[11px] text-[#4B4B52]">
                          {activeChannel.is_private
                            ? 'Privat: divisi + posisi terpilih'
                            : 'Terbuka: semua karyawan'}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-pressed={activeChannel.is_private}
                        onClick={() => void handleToggleChannelPrivate()}
                        className={`min-h-[34px] rounded-md px-2.5 text-[11px] font-bold transition-colors ${
                          activeChannel.is_private
                            ? 'bg-[#1E40AF] text-white'
                            : 'border border-[#0B0B0D]/20 bg-white text-[#0B0B0D]'
                        }`}
                      >
                        {activeChannel.is_private ? 'Privat' : 'Publik'}
                      </button>
                    </div>

                    {activeChannel.is_private && (
                      <div className="space-y-1.5 border-t border-[#0B0B0D]/10 pt-2.5">
                        <p className="text-[11px] font-semibold text-[#4B4B52]">
                          Izinkan Posisi Tertentu:
                        </p>
                        {!accessTableReady ? (
                          <p className="text-[11px] text-[#4B4B52]">
                            Jalankan{' '}
                            <code className="font-mono font-semibold text-[#0B0B0D]">
                              supabase_channel_position_access.sql
                            </code>{' '}
                            di Supabase untuk mengaktifkan daftar posisi.
                          </p>
                        ) : (
                          <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
                            {allPositions.map((pos) => {
                              const checked = allowedPositionIds.includes(pos.id)
                              return (
                                <label
                                  key={pos.id}
                                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-[11px] hover:bg-[#F6F6F5]"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => void handleToggleAllowedPosition(pos.id)}
                                    className="h-4 w-4 rounded border-[#0B0B0D]/30 accent-[#1E40AF]"
                                  />
                                  <span className="truncate text-[#18181B]">{pos.title}</span>
                                </label>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <p className="mb-2 text-[11px] font-semibold text-[#4B4B52]">
                    Jalur Cepat Koordinasi
                  </p>
                  <div className="space-y-1.5 rounded-lg border border-[#0B0B0D]/10 bg-white p-3 text-[11px] leading-relaxed text-[#27272A]">
                    <p>
                      <strong>Uang / Harga / Izin Belanja:</strong> CFO (Valen)
                    </p>
                    <p>
                      <strong>SOP / Lintas-Unit / RG3C:</strong> COO (Iqbal)
                    </p>
                    <p>
                      <strong>Promosi / Konten / Ads:</strong> CMO (Sulthan)
                    </p>
                    <p>
                      <strong>Fitur / Update Web:</strong> Head of Unit → Developer
                    </p>
                  </div>
                </div>

                {activeDivisionMemberList.length > 0 && (
                  <div>
                    <p className="mb-2 text-[11px] font-semibold text-[#4B4B52]">
                      Anggota Divisi ({activeDivisionMemberList.length})
                    </p>
                    <div className="space-y-2 rounded-lg border border-[#0B0B0D]/10 bg-white p-3">
                      {activeDivisionMemberList.map((m) => (
                        <div key={m.id} className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-[#0B0B0D]">
                            {m.employee_profiles?.name || 'Member'}
                          </span>
                          <span className="rounded bg-[#F6F6F5] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#4B4B52]">
                            {m.role_in_division}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeDivisionGuides.length > 0 && (
                  <div>
                    <p className="mb-2 text-[11px] font-semibold text-[#4B4B52]">
                      PDF Panduan Jabatan
                    </p>
                    <div className="space-y-2">
                      {activeDivisionGuides.map((g) => (
                        <a
                          key={g.slug}
                          href={g.pdfUrl}
                          download
                          className="block rounded-lg border border-[#0B0B0D]/12 bg-white px-3 py-2 transition-colors hover:border-[#0B0B0D]"
                        >
                          <p className="font-bold text-[#0B0B0D]">{g.title}</p>
                          <p className="text-[11px] text-[#4B4B52]">{g.name} · Unduh PDF</p>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <a
                  href={MASTER_GUIDE.pdfUrl}
                  download
                  className="flex min-h-[42px] w-full items-center justify-center rounded-lg border border-[#0B0B0D]/20 bg-white text-xs font-bold text-[#0B0B0D] transition-colors hover:bg-[#0B0B0D] hover:text-white"
                >
                  Unduh Handbook Induk (PDF)
                </a>
              </div>
            </aside>
          )}
        </div>
      ) : selectedUser ? (
        /* DIRECT MESSAGE AREA */
        <div className="flex w-full max-w-full flex-1 flex-col bg-white">
          <div className="flex h-16 shrink-0 items-center gap-3 border-b border-[#0B0B0D]/10 bg-white px-4 md:px-6">
            <button
              type="button"
              aria-label="Kembali ke daftar kontak"
              onClick={() => setActivePane(null)}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#0B0B0D]/15 text-[#0B0B0D] hover:bg-[#F6F6F5] md:hidden"
            >
              <CaretLeft size={18} weight="bold" aria-hidden="true" />
            </button>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#0B0B0D] text-xs font-bold text-white">
              {renderAvatar(
                selectedUser.avatar_url,
                selectedUser.name,
                36,
                'h-full w-full object-cover'
              )}
            </div>
            <div>
              <h2 className="flex items-center gap-1 text-sm font-bold text-[#0B0B0D]">
                {selectedUser.name}
                {selectedUser.is_approved && <VerifiedBadge className="h-4 w-4" />}
              </h2>
              <p className="text-xs text-[#4B4B52]">
                {selectedUser.position_title || 'Member'}
              </p>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#F6F6F5]/60 p-5">
            {dmMessages.map((msg, idx) => {
              const isMine = msg.sender_id === profile?.id
              return (
                <div
                  key={msg.id || idx}
                  className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[75%] rounded-lg px-3.5 py-2.5 text-sm ${
                      isMine
                        ? 'bg-[#0B0B0D] text-white'
                        : 'border border-[#0B0B0D]/12 bg-white text-[#0B0B0D]'
                    }`}
                  >
                    {msg.image_url && (
                      <div className="-mx-1.5 -mt-0.5 mb-2 overflow-hidden rounded-md">
                        <a href={msg.image_url} target="_blank" rel="noreferrer">
                          <img
                            src={msg.image_url}
                            alt="Lampiran gambar"
                            width={400}
                            height={260}
                            className="max-h-64 w-auto max-w-full object-cover"
                          />
                        </a>
                      </div>
                    )}
                    {msg.content !== 'Sent an image' && <div>{msg.content}</div>}
                    <div
                      className={`mt-1 text-right text-[11px] ${
                        isMine ? 'text-white/70' : 'text-[#4B4B52]'
                      }`}
                    >
                      {new Date(msg.created_at).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                </div>
              )
            })}
            <div ref={messagesEndRef} />
          </div>

          <div className="shrink-0 border-t border-[#0B0B0D]/10 bg-white p-3.5 md:p-4">
            {imageFile && (
              <div className="mb-2 flex items-center justify-between rounded-lg bg-[#F6F6F5] px-3 py-2 text-xs text-[#0B0B0D]">
                <span className="truncate">{imageFile.name}</span>
                <button
                  type="button"
                  onClick={() => setImageFile(null)}
                  className="ml-2 font-bold text-[#4B4B52] hover:text-[#0B0B0D]"
                >
                  Hapus
                </button>
              </div>
            )}
            <form onSubmit={handleSendMessage} className="flex gap-2">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                ref={fileInputRef}
                onChange={(e) => {
                  if (e.target.files?.[0]) setImageFile(e.target.files[0])
                }}
              />
              <button
                type="button"
                aria-label="Lampirkan gambar"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#0B0B0D]/18 bg-white text-[#0B0B0D] transition-colors hover:bg-[#0B0B0D] hover:text-white"
              >
                <Paperclip size={18} weight="regular" aria-hidden="true" />
              </button>
              <label htmlFor="chat-message-input" className="sr-only">
                Tulis pesan
              </label>
              <input
                id="chat-message-input"
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={`Pesan ke ${selectedUser.name}...`}
                className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3 py-2 text-sm text-[#0B0B0D] placeholder:text-[#4B4B52] focus:border-[#1E40AF] focus:bg-white"
              />
              <button
                type="submit"
                disabled={(!newMessage.trim() && !imageFile) || isSending}
                className="min-h-[44px] shrink-0 rounded-lg bg-[#0B0B0D] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#27272A] disabled:opacity-45 sm:px-5"
              >
                {isSending ? '...' : 'Kirim'}
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="hidden flex-1 flex-col items-center justify-center bg-[#F6F6F5]/50 text-sm text-[#4B4B52] md:flex">
          Pilih #channel divisi atau anggota tim di sebelah kiri.
        </div>
      )}

      {/* CREATE CHANNEL MODAL */}
      {isCreateChannelOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-channel-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[#0B0B0D]/12 bg-white p-6 text-[#0B0B0D] shadow-xl">
            <h2 id="create-channel-title" className="text-lg font-bold text-[#0B0B0D]">
              Buat Channel Baru
            </h2>
            <p className="mt-1 text-xs text-[#4B4B52]">
              Tambahkan ruang diskusi untuk proyek, event, atau kebutuhan divisi tertentu.
            </p>

            <form onSubmit={handleCreateChannel} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="new-channel-div"
                  className="mb-1.5 block text-xs font-semibold text-[#27272A]"
                >
                  Divisi
                </label>
                <select
                  id="new-channel-div"
                  value={newChannelDivId}
                  onChange={(e) => setNewChannelDivId(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-[#0B0B0D]/18 bg-white px-3 py-2 text-sm text-[#0B0B0D]"
                >
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="new-channel-name"
                  className="mb-1.5 block text-xs font-semibold text-[#27272A]"
                >
                  Nama Channel
                </label>
                <input
                  id="new-channel-name"
                  type="text"
                  required
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder="mis. sprint-mei atau event-rg3c"
                  className="min-h-[44px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 py-2 text-sm text-[#0B0B0D] focus:border-[#1E40AF] focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="new-channel-desc"
                  className="mb-1.5 block text-xs font-semibold text-[#27272A]"
                >
                  Deskripsi Singkat
                </label>
                <input
                  id="new-channel-desc"
                  type="text"
                  value={newChannelDesc}
                  onChange={(e) => setNewChannelDesc(e.target.value)}
                  placeholder="Untuk apa channel ini dipakai?"
                  className="min-h-[44px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 py-2 text-sm text-[#0B0B0D] focus:border-[#1E40AF] focus:bg-white"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-[#27272A]">
                <input
                  type="checkbox"
                  checked={newChannelPrivate}
                  onChange={(e) => setNewChannelPrivate(e.target.checked)}
                  className="h-4 w-4 rounded border-[#0B0B0D]/30 accent-[#1E40AF]"
                />
                Channel privat (hanya anggota divisi &amp; posisi yang diizinkan)
              </label>

              {isLeadership && (
                <label className="flex items-center gap-2 text-xs font-semibold text-[#27272A]">
                  <input
                    type="checkbox"
                    checked={newChannelAnnouncement}
                    onChange={(e) => setNewChannelAnnouncement(e.target.checked)}
                    className="h-4 w-4 rounded border-[#0B0B0D]/30 accent-[#1E40AF]"
                  />
                  Jadikan channel pengumuman (hanya pimpinan / lead yang bisa kirim)
                </label>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateChannelOpen(false)}
                  className="min-h-[44px] flex-1 rounded-lg border border-[#0B0B0D]/20 bg-white text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isCreatingChannel || !newChannelName.trim()}
                  className="min-h-[44px] flex-1 rounded-lg bg-[#0B0B0D] text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-45"
                >
                  {isCreatingChannel ? 'Membuat...' : 'Buat Channel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
