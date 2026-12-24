export type RankNode = {
  level: number
  title: string
  expRequired: number // Total EXP needed to REACH this level
}

export type PositionGuide = {
  id: string
  position_id: string
  title: string
  content: string
  order_idx: number
  job_positions?: { title: string }
}

export type MissionMessage = {
  id: string
  mission_id: string
  sender_id: string
  content: string
  image_url?: string | null
  created_at: string
  employee_profiles?: { name: string; avatar_url: string | null; job_positions?: { title: string } }
}

export type ObjectiveHistory = {
  id: string
  mission_id: string
  old_description: string
  changed_by: string
  created_at: string
  employee_profiles?: { name: string }
}

export type MissionStatus = 'available' | 'in_progress' | 'pending_review' | 'completed' | 'failed'

export type JobBrief = {
  id: string
  title: string
  description: string
  deadline: string // Legacy text
  deadline_date?: string // Exact Date string (YYYY-MM-DD)
  status: MissionStatus
  rewardExp: number
  rewardIdr: number
  submissionLink?: string
  
  // Targeting
  targetType?: 'global' | 'category' | 'position' | 'individual'
  targetCategory?: string
  targetPositionId?: string
  targetEmployeeId?: string
  createdBy?: string

  // PSA Work Coordination links
  accountId?: string | null
  contractId?: string | null
  ticketId?: string | null
  priority?: 'low' | 'medium' | 'high' | 'critical'
  estimatedHours?: number
  billableRateIdr?: number
}

export type JobPosition = {
  id: string
  title: string
  category: 'C-Suite' | 'Management' | 'Operational'
  reports_to: string | null
  can_assign_missions?: boolean
  salary_rvc?: number
  max_rvc?: number
}

export type Division = {
  id: string
  slug: string
  name: string
  description: string
  order_idx: number
}

export type DivisionMember = {
  id: string
  division_id: string
  employee_id: string
  role_in_division: 'lead' | 'member' | 'guest'
  employee_profiles?: {
    id: string
    name: string
    avatar_url: string | null
    is_approved: boolean
    job_positions?: { title: string } | { title: string }[] | null
  } | null
}

export type ChatChannel = {
  id: string
  division_id: string | null
  slug: string
  name: string
  description: string
  is_announcement: boolean
  is_private: boolean
  created_by?: string | null
  order_idx: number
}

export type ChannelMessage = {
  id: string
  channel_id: string
  sender_id: string
  content: string
  image_url?: string | null
  reply_to_id?: string | null
  is_pinned: boolean
  created_at: string
  employee_profiles?: {
    name: string
    avatar_url: string | null
    is_approved?: boolean
    job_positions?: { title: string } | { title: string }[] | null
  } | null
}

export type CalendarEvent = {
  id: string
  employee_id: string
  title: string
  description: string
  event_date: string // YYYY-MM-DD
}

export type AppRole =
  | 'holding_admin'
  | 'finance'
  | 'marketing_sales'
  | 'unit_lead'
  | 'delivery_staff'
  | 'client'

export type EmployeeProfile = {
  id: string
  email?: string
  name: string
  currentExp: number
  balanceIdr: number
  is_approved: boolean
  position?: JobPosition | null
  paymentChannelId?: string | null
  paymentAccount?: string | null
  avatarUrl?: string | null
  identityCardUrl?: string | null
  nda_signed_at?: string | null
  phoneNumber?: string | null
  appRole: AppRole
  accountId?: string | null
  hourlyCostIdr?: number
  sharePct?: number
  shareUnits?: number
}

// Seniority logic based on EXP within the same position
export type Seniority = 'Junior' | 'Senior' | 'Expert'

export const getSeniority = (exp: number): Seniority => {
  if (exp < 2000) return 'Junior'
  if (exp < 8000) return 'Senior'
  return 'Expert'
}
