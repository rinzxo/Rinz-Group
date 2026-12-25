import { supabase } from './supabase'

export type WorkMode = 'wfh' | 'wfo' | 'mobile'

export type WorkHoliday = {
  date: string // YYYY-MM-DD
  name: string
}

export type WorkSchedule = {
  id: string
  active_days: number[] // 1=Mon .. 7=Sun
  window_start: string // HH:MM:SS or HH:MM
  window_end: string
  timezone: string
  enforce_checkin: boolean
  min_progress_chars: number
  holidays: WorkHoliday[]
  updated_at?: string
}

export type AttendanceLog = {
  id: string
  employee_id: string
  work_date: string // YYYY-MM-DD (WIB)
  check_in_at: string
  check_out_at: string | null
  work_mode: WorkMode
  plan_today: string
  progress_summary: string
  proof_url?: string | null
  linked_mission_id?: string | null
  linked_ticket_id?: string | null
  auto_activity_count: number
  status: 'working' | 'completed'
  employee_profiles?: {
    name: string
    email?: string
    avatar_url?: string | null
    job_positions?: { title: string; category?: string } | { title: string; category?: string }[] | null
  } | null
}

export type TodaySystemProgress = {
  totalCount: number
  missionsCount: number
  ticketsCount: number
  timesheetsCount: number
}

export const DEFAULT_WORK_SCHEDULE: WorkSchedule = {
  id: 'default',
  active_days: [1, 2, 3, 4, 5],
  window_start: '08:00',
  window_end: '17:00',
  timezone: 'Asia/Jakarta',
  enforce_checkin: true,
  min_progress_chars: 15,
  holidays: [],
}

function normalizeHolidays(raw: unknown): WorkHoliday[] {
  if (!Array.isArray(raw)) return []
  const byDate = new Map<string, WorkHoliday>()
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const date = String((item as any).date || '').trim().slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
    const name = String((item as any).name || 'Hari Libur').trim() || 'Hari Libur'
    byDate.set(date, { date, name })
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date))
}

export function getTodayHoliday(schedule: WorkSchedule, now: Date = new Date()): WorkHoliday | null {
  const { dateStr } = getWibParts(now)
  return (schedule.holidays || []).find((h) => h.date === dateStr) || null
}

export function getWibParts(now: Date = new Date()) {
  // WIB = UTC+7 (no DST in Indonesia)
  const wib = new Date(now.getTime() + 7 * 3600 * 1000)
  const year = wib.getUTCFullYear()
  const month = String(wib.getUTCMonth() + 1).padStart(2, '0')
  const day = String(wib.getUTCDate()).padStart(2, '0')
  const hours = wib.getUTCHours()
  const minutes = wib.getUTCMinutes()
  const jsDay = wib.getUTCDay() // 0=Sun .. 6=Sat
  const isoDay = jsDay === 0 ? 7 : jsDay // 1=Mon .. 7=Sun
  return {
    dateStr: `${year}-${month}-${day}`,
    isoDay,
    minutesOfDay: hours * 60 + minutes,
    timeLabel: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
  }
}

export function parseTimeToMinutes(timeStr: string): number {
  const [h, m] = String(timeStr || '08:00').split(':').map((n) => parseInt(n, 10) || 0)
  return h * 60 + m
}

export function isWithinWorkWindow(schedule: WorkSchedule, now: Date = new Date()): boolean {
  if (!schedule.enforce_checkin) return false
  if (getTodayHoliday(schedule, now)) return false
  const { isoDay, minutesOfDay } = getWibParts(now)
  if (!schedule.active_days.includes(isoDay)) return false
  const startMin = parseTimeToMinutes(schedule.window_start)
  const endMin = parseTimeToMinutes(schedule.window_end)
  if (endMin >= startMin) {
    return minutesOfDay >= startMin && minutesOfDay <= endMin
  }
  // Overnight window support (e.g. 22:00 - 06:00)
  return minutesOfDay >= startMin || minutesOfDay <= endMin
}

export function canCompleteCheckout(
  progressSummary: string,
  autoActivityCount: number,
  minProgressChars = 15
): boolean {
  const trimmedLen = progressSummary.trim().length
  if (trimmedLen >= minProgressChars) return true
  if (autoActivityCount > 0 && trimmedLen >= 3) return true
  return false
}

export async function fetchWorkSchedule(): Promise<WorkSchedule> {
  const { data, error } = await supabase
    .from('work_schedules')
    .select('*')
    .eq('id', 'default')
    .maybeSingle()

  if (error || !data) {
    return DEFAULT_WORK_SCHEDULE
  }
  return {
    ...DEFAULT_WORK_SCHEDULE,
    ...data,
    window_start: String(data.window_start || '08:00').slice(0, 5),
    window_end: String(data.window_end || '17:00').slice(0, 5),
    holidays: normalizeHolidays(data.holidays),
  } as WorkSchedule
}

export async function updateWorkSchedule(
  payload: Pick<
    WorkSchedule,
    'active_days' | 'window_start' | 'window_end' | 'enforce_checkin' | 'min_progress_chars' | 'holidays'
  >,
  userId: string
): Promise<WorkSchedule> {
  const { data, error } = await supabase
    .from('work_schedules')
    .upsert(
      {
        id: 'default',
        ...payload,
        holidays: normalizeHolidays(payload.holidays),
        timezone: 'Asia/Jakarta',
        updated_by: userId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    .select()
    .single()

  if (error) throw error
  return {
    ...DEFAULT_WORK_SCHEDULE,
    ...data,
    window_start: String(data.window_start || '08:00').slice(0, 5),
    window_end: String(data.window_end || '17:00').slice(0, 5),
    holidays: normalizeHolidays(data.holidays),
  } as WorkSchedule
}

export async function fetchTodayAttendance(employeeId: string): Promise<AttendanceLog | null> {
  const { dateStr } = getWibParts()
  const { data, error } = await supabase
    .from('attendance_logs')
    .select('*')
    .eq('employee_id', employeeId)
    .eq('work_date', dateStr)
    .maybeSingle()

  if (error) {
    if (error.message.includes('does not exist') || error.code === '42P01') return null
    throw error
  }
  return (data as AttendanceLog) || null
}

export async function fetchUnclosedPreviousAttendance(employeeId: string): Promise<AttendanceLog | null> {
  const { dateStr } = getWibParts()
  const { data, error } = await supabase
    .from('attendance_logs')
    .select('*')
    .eq('employee_id', employeeId)
    .eq('status', 'working')
    .lt('work_date', dateStr)
    .order('work_date', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    if (error.message.includes('does not exist') || error.code === '42P01') return null
    return null
  }
  return (data as AttendanceLog) || null
}

export async function fetchTodaySystemProgress(
  employeeId: string,
  targetDateStr?: string
): Promise<TodaySystemProgress> {
  const dateStr = targetDateStr || getWibParts().dateStr
  // Convert WIB date boundaries to ISO UTC
  const startIso = new Date(`${dateStr}T00:00:00+07:00`).toISOString()
  const endIso = new Date(`${dateStr}T23:59:59+07:00`).toISOString()

  const [missionsRes, ticketsRes, timesheetsRes] = await Promise.all([
    supabase
      .from('employee_mission_progress')
      .select('mission_id', { count: 'exact', head: true })
      .eq('employee_id', employeeId)
      .in('status', ['pending_review', 'completed'])
      .gte('completed_at', startIso)
      .lte('completed_at', endIso),
    supabase
      .from('ticket_messages')
      .select('id', { count: 'exact', head: true })
      .eq('sender_id', employeeId)
      .gte('created_at', startIso)
      .lte('created_at', endIso),
    supabase
      .from('work_time_logs')
      .select('id', { count: 'exact', head: true })
      .eq('employee_id', employeeId)
      .gte('created_at', startIso)
      .lte('created_at', endIso),
  ])

  const missionsCount = missionsRes.count || 0
  const ticketsCount = ticketsRes.count || 0
  const timesheetsCount = timesheetsRes.count || 0

  return {
    missionsCount,
    ticketsCount,
    timesheetsCount,
    totalCount: missionsCount + ticketsCount + timesheetsCount,
  }
}

export async function checkInToday(params: {
  employeeId: string
  workMode: WorkMode
  planToday: string
}): Promise<AttendanceLog> {
  const { dateStr } = getWibParts()
  const { data, error } = await supabase
    .from('attendance_logs')
    .upsert(
      {
        employee_id: params.employeeId,
        work_date: dateStr,
        work_mode: params.workMode,
        plan_today: params.planToday.trim(),
        status: 'working',
        check_in_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'employee_id,work_date' }
    )
    .select()
    .single()

  if (error) throw error
  return data as AttendanceLog
}

export async function checkOutAttendance(params: {
  logId: string
  progressSummary: string
  proofUrl?: string | null
  linkedMissionId?: string | null
  autoActivityCount: number
}): Promise<AttendanceLog> {
  const { data, error } = await supabase
    .from('attendance_logs')
    .update({
      check_out_at: new Date().toISOString(),
      progress_summary: params.progressSummary.trim(),
      proof_url: params.proofUrl || null,
      linked_mission_id: params.linkedMissionId || null,
      auto_activity_count: params.autoActivityCount,
      status: 'completed',
      updated_at: new Date().toISOString(),
    })
    .eq('id', params.logId)
    .select()
    .single()

  if (error) throw error
  return data as AttendanceLog
}

export async function fetchTeamAttendanceByDate(workDate: string): Promise<AttendanceLog[]> {
  const { data, error } = await supabase
    .from('attendance_logs')
    .select('*, employee_profiles(name, email, avatar_url, job_positions(title, category))')
    .eq('work_date', workDate)
    .order('check_in_at', { ascending: false })

  if (error) {
    if (error.message.includes('does not exist') || error.code === '42P01') return []
    throw error
  }
  return (data || []) as AttendanceLog[]
}

export async function fetchMonthlyAttendanceCounts(
  periodMonth: string // YYYY-MM
): Promise<Record<string, { presentDays: number; completedDays: number }>> {
  const startDate = `${periodMonth}-01`
  const [y, m] = periodMonth.split('-').map(Number)
  const lastDay = new Date(y, m, 0).getDate()
  const endDate = `${periodMonth}-${String(lastDay).padStart(2, '0')}`

  const { data, error } = await supabase
    .from('attendance_logs')
    .select('employee_id, status')
    .gte('work_date', startDate)
    .lte('work_date', endDate)

  if (error || !data) return {}

  const counts: Record<string, { presentDays: number; completedDays: number }> = {}
  for (const row of data) {
    if (!counts[row.employee_id]) {
      counts[row.employee_id] = { presentDays: 0, completedDays: 0 }
    }
    counts[row.employee_id].presentDays += 1
    if (row.status === 'completed') {
      counts[row.employee_id].completedDays += 1
    }
  }
  return counts
}
