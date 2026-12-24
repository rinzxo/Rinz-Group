import { createContext, useContext, useState, useEffect } from 'react'
import type { ReactNode } from 'react'
import { Capacitor } from '@capacitor/core'
import type { EmployeeProfile, JobBrief, PositionGuide, CalendarEvent } from '../types/member'
import { supabase } from '../services/supabase'
import { setupNativePushNotifications } from '../services/nativeApp'
import { useUI } from './UIContext'

type MemberContextType = {
  profile: EmployeeProfile | null
  briefs: JobBrief[]
  guides: PositionGuide[]
  calendarEvents: CalendarEvent[]
  allPositions: { id: string, title: string }[]
  isLoading: boolean
  addExp: (amount: number) => Promise<void>
  addBalanceIdr: (amount: number) => Promise<void>
  acceptBrief: (id: string) => Promise<void>
  submitBrief: (id: string, link: string) => Promise<void>
  addCalendarEvent: (event: Omit<CalendarEvent, 'id' | 'employee_id'>) => Promise<void>
  addGuide: (positionId: string, title: string, content: string) => Promise<void>
  refreshProfile: () => Promise<void>
}

const MemberContext = createContext<MemberContextType | undefined>(undefined)

export function MemberProvider({ children }: { children: ReactNode }) {
  const { showAlert } = useUI()
  const [profile, setProfile] = useState<EmployeeProfile | null>(null)
  const [briefs, setBriefs] = useState<JobBrief[]>([])
  const [guides, setGuides] = useState<PositionGuide[]>([])
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([])
  const [allPositions, setAllPositions] = useState<{ id: string, title: string }[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // Web Push Setup
  const setupPushNotifications = async (userId: string) => {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
      
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') return;

      const registration = await navigator.serviceWorker.ready;
      
      // Get the VAPID public key from env
      const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
      if (!vapidPublicKey) return;

      const urlBase64ToUint8Array = (base64String: string) => {
        const padding = '='.repeat((4 - base64String.length % 4) % 4);
        const base64 = (base64String + padding)
          .replace(/\-/g, '+')
          .replace(/_/g, '/');
        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; ++i) {
          outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
      };

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
      });

      // Save to Supabase
      if (subscription) {
        await supabase
          .from('employee_profiles')
          .update({ push_subscription: JSON.parse(JSON.stringify(subscription)) })
          .eq('id', userId);
      }
    } catch (err) {
      console.error('Failed to setup push notifications:', err);
    }
  };

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setIsLoading(true)
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !sessionData?.session?.user) throw sessionError || new Error('No user')

      const userId = sessionData.session.user.id

      // Fetch Profile with Position
      const { data: profileData } = await supabase
        .from('employee_profiles')
        .select(`
          *,
          job_positions (
            id, title, category, reports_to
          )
        `)
        .eq('id', userId)
        .single()

      if (profileData) {
        // Fetch shareholder equity linked to this account (by employee_id or holder_name)
        let sharePct = 0
        let shareUnits = 0
        try {
          const { data: equityRows } = await supabase
            .from('equity_holdings')
            .select('employee_id, holder_name, share_pct, share_units')
          if (equityRows) {
            const myRows = equityRows.filter(
              (r: any) =>
                r.employee_id === userId ||
                (r.holder_name &&
                  profileData.name &&
                  r.holder_name.trim().toLowerCase() === profileData.name.trim().toLowerCase())
            )
            sharePct = myRows.reduce((s: number, r: any) => s + Number(r.share_pct || 0), 0)
            shareUnits = myRows.reduce((s: number, r: any) => s + Number(r.share_units || 0), 0)
          }
        } catch {
          // Optional if equity_holdings not yet created
        }

        setProfile({
          id: profileData.id,
          name: profileData.name,
          email: profileData.email,
          currentExp: profileData.current_exp,
          balanceIdr: Number(profileData.total_rvc || 0),
          is_approved: profileData.is_approved,
          position: profileData.job_positions ? {
            id: profileData.job_positions.id,
            title: profileData.job_positions.title,
            category: profileData.job_positions.category,
            reports_to: profileData.job_positions.reports_to
          } : null,
          paymentChannelId: profileData.payment_channel_id,
          paymentAccount: profileData.payment_account,
          avatarUrl: profileData.avatar_url,
          identityCardUrl: profileData.identity_card_url,
          nda_signed_at: profileData.nda_signed_at,
          phoneNumber: profileData.phone_number,
          appRole: profileData.app_role || 'delivery_staff',
          accountId: profileData.account_id || null,
          hourlyCostIdr: Number(profileData.hourly_cost_idr || 100000),
          sharePct,
          shareUnits,
        })
        // Request and save push token/subscription (native FCM or browser Web Push)
        if (Capacitor.isNativePlatform()) {
          void setupNativePushNotifications(userId)
        } else {
          void setupPushNotifications(userId)
        }
      }

      // Fetch All Positions for AI Context
      const { data: positionsData } = await supabase.from('job_positions').select('id, title')
      if (positionsData) {
        setAllPositions(positionsData as {id: string, title: string}[])
      }

      // Fetch Job Guides
      if (profileData) {
        const isLeadership =
          profileData.app_role === 'holding_admin' ||
          profileData.app_role === 'unit_lead' ||
          profileData.job_positions?.category === 'C-Suite';
        let query = supabase.from('position_guides').select('*, job_positions(title)').order('order_idx', { ascending: true });
        
        if (!isLeadership && profileData.job_positions?.id) {
          query = query.eq('position_id', profileData.job_positions.id);
        }
        
        const { data: guidesData } = await query;
        if (guidesData) {
          setGuides(guidesData as PositionGuide[]);
        }
      }

      // Fetch Briefs
      const { data: missionProgress } = await supabase
        .from('employee_mission_progress')
        .select('mission_id, status, submission_link')
        .eq('employee_id', userId)

      const { data: dbBriefs } = await supabase.from('job_briefs').select('*')
      if (dbBriefs && profileData) {
        const mergedBriefs = dbBriefs.map(b => {
          const prog = (missionProgress || []).find(p => p.mission_id === b.id)
          return {
            id: b.id,
            title: b.title,
            description: b.description,
            deadline: b.deadline,
            deadline_date: b.deadline_date,
            status: prog ? prog.status : 'available',
            rewardExp: b.reward_exp,
            rewardIdr: Number(b.reward_rvc || 0),
            submissionLink: prog ? prog.submission_link : undefined,
            targetType: b.target_type,
            targetCategory: b.target_category,
            targetPositionId: b.target_position_id,
            targetEmployeeId: b.target_employee_id,
            accountId: b.account_id || null,
            contractId: b.contract_id || null,
            ticketId: b.ticket_id || null,
            priority: b.priority || 'medium',
            estimatedHours: Number(b.estimated_hours || 0),
            billableRateIdr: Number(b.billable_rate_idr || 0),
          } as JobBrief
        })

        // Filter based on targeting rules
        const filteredBriefs = mergedBriefs.filter(b => {
          if (!b.targetType || b.targetType === 'global') return true
          if (b.targetType === 'category' && b.targetCategory === profileData.job_positions?.category) return true
          if (b.targetType === 'position' && b.targetPositionId === profileData.job_positions?.id) return true
          if (b.targetType === 'individual' && b.targetEmployeeId === profileData.id) return true
          return false
        })

        setBriefs(filteredBriefs)
      }

      // Fetch Calendar Events
      const { data: calEvents } = await supabase
        .from('calendar_events')
        .select('*')
        .eq('employee_id', userId)
      if (calEvents) {
        setCalendarEvents(calEvents as CalendarEvent[])
      }

    } catch (error) {
      console.error('Error fetching member data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const addExp = async (amount: number) => {
    if (!profile) return
    const newExp = profile.currentExp + amount
    setProfile(prev => prev ? { ...prev, currentExp: newExp } : null)
    await supabase.from('employee_profiles').update({ current_exp: newExp }).eq('id', profile.id)
  }

  const addBalanceIdr = async (amount: number) => {
    if (!profile) return
    const nextBalance = profile.balanceIdr + amount
    setProfile(prev => prev ? { ...prev, balanceIdr: nextBalance } : null)
    await supabase.from('employee_profiles').update({ total_rvc: nextBalance }).eq('id', profile.id)
  }

  const acceptBrief = async (id: string) => {
    if (!profile) return
    const brief = briefs.find(b => b.id === id)
    if (!brief || brief.status !== 'available') return

    const prevBriefs = [...briefs]
    setBriefs((prev) => prev.map((b) => b.id === id ? { ...b, status: 'in_progress' } : b))
    
    const { error } = await supabase.from('employee_mission_progress').upsert({
      employee_id: profile.id,
      mission_id: id,
      status: 'in_progress'
    })

    if (error) {
      await showAlert('Error accepting mission: ' + error.message, 'Error')
      setBriefs(prevBriefs)
    }
  }

  const submitBrief = async (id: string, link: string) => {
    if (!profile) return
    const brief = briefs.find(b => b.id === id)
    if (!brief || brief.status === 'completed' || brief.status === 'pending_review') return

    // Save previous state for rollback
    const prevBriefs = [...briefs]

    // Optimistic update
    setBriefs((prev) => prev.map((b) => b.id === id ? { ...b, status: 'pending_review', submissionLink: link } : b))
    
    const { error } = await supabase.from('employee_mission_progress').upsert({
      employee_id: profile.id,
      mission_id: id,
      status: 'pending_review',
      submission_link: link
    })

    if (error) {
      await showAlert('Error submitting work: ' + error.message, 'Error')
      // Rollback
      setBriefs(prevBriefs)
    }
  }

  const addCalendarEvent = async (event: Omit<CalendarEvent, 'id' | 'employee_id'>) => {
    if (!profile) return
    const payload = {
      employee_id: profile.id,
      title: event.title,
      description: event.description,
      event_date: event.event_date
    }
    
    const { data, error } = await supabase.from('calendar_events').insert([payload]).select().single()
    if (error) {
      await showAlert('Failed to add calendar event: ' + error.message, 'Error')
      console.error('Failed to add calendar event:', error)
      throw error
    }
    if (data) {
      setCalendarEvents(prev => [...prev, data as CalendarEvent])
    }
  }

  const addGuide = async (positionId: string, title: string, content: string) => {
    if (!profile) return
    const { data, error } = await supabase.from('position_guides').insert([{ position_id: positionId, title, content }]).select('*, job_positions(title)').single()
    if (error) {
      await showAlert('Failed to add guide: ' + error.message, 'Error')
      console.error('Failed to add guide:', error)
      throw error
    }
    if (data) {
      const isLeadership =
        profile.appRole === 'holding_admin' ||
        profile.appRole === 'unit_lead' ||
        profile.position?.category === 'C-Suite';
      if (isLeadership || profile.position?.id === positionId) {
        setGuides(prev => [...prev, data as PositionGuide])
      }
    }
  }

  return (
    <MemberContext.Provider
      value={{
        profile,
        briefs,
        guides,
        calendarEvents,
        allPositions,
        isLoading,
        addExp,
        addBalanceIdr,
        acceptBrief,
        submitBrief,
        addCalendarEvent,
        addGuide,
        refreshProfile: fetchData,
      }}
    >
      {children}
    </MemberContext.Provider>
  )
}

export function useMember() {
  const context = useContext(MemberContext)
  if (context === undefined) {
    throw new Error('useMember must be used within a MemberProvider')
  }
  return context
}
