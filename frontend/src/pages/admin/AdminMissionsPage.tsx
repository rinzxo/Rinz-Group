import { useState, useEffect } from 'react'
import { supabase } from '../../services/supabase'
import type { JobPosition, JobBrief } from '../../types/member'
import { useUI } from '../../context/UIContext'
import { CustomSelect } from '../../components/ui/CustomSelect'
import { CustomDatePicker } from '../../components/ui/CustomDatePicker'
import { useMember } from '../../context/MemberContext'
import { sendPushNotification } from '../../services/notify'

type PendingSubmission = {
  employee_id: string
  mission_id: string
  submission_link: string
  employee: { name: string, email: string }
  mission: JobBrief
}

export function AdminMissionsPage() {
  const { showAlert, showConfirm } = useUI()
  const [missions, setMissions] = useState<JobBrief[]>([])
  const [submissions, setSubmissions] = useState<PendingSubmission[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [isCreating, setIsCreating] = useState(false)
  const [newMission, setNewMission] = useState({ 
    title: '', description: '', deadline: '', deadline_date: '', reward_exp: '100', reward_rvc: '10',
    target_type: 'global', target_category: '', target_position_id: '', target_employee_id: ''
  })
  const { profile } = useMember() // To get creator id

  // Data for targeting dropdowns
  const [positions, setPositions] = useState<JobPosition[]>([])
  const [employees, setEmployees] = useState<{id: string, name: string}[]>([])

  useEffect(() => {
    fetchData()
    fetchTargetData()
  }, [])

  const fetchTargetData = async () => {
    const [posRes, empRes] = await Promise.all([
      supabase.from('job_positions').select('*').order('category').order('title'),
      supabase.from('employee_profiles').select('id, name').eq('is_approved', true).order('name')
    ])
    if (posRes.data) setPositions(posRes.data)
    if (empRes.data) setEmployees(empRes.data)
  }

  const fetchData = async () => {
    setIsLoading(true)
    
    // Fetch all briefs
    const { data: briefs } = await supabase.from('job_briefs').select('*')
    if (briefs) {
      setMissions(briefs.map(b => ({
        id: b.id,
        title: b.title,
        description: b.description,
        deadline: b.deadline,
        deadline_date: b.deadline_date,
        status: 'available',
        rewardExp: b.reward_exp,
        rewardRVC: b.reward_rvc,
        targetType: b.target_type,
        targetCategory: b.target_category,
        targetPositionId: b.target_position_id,
        targetEmployeeId: b.target_employee_id,
        createdBy: b.created_by
      })))
    }

    // Fetch pending submissions
    const { data: pendingData } = await supabase
      .from('employee_mission_progress')
      .select(`
        employee_id,
        mission_id,
        submission_link,
        employee_profiles ( name, email ),
        job_briefs ( id, title, description, reward_exp, reward_rvc, deadline )
      `)
      .eq('status', 'pending_review')

    if (pendingData) {
      setSubmissions(pendingData.map((d: any) => ({
        employee_id: d.employee_id,
        mission_id: d.mission_id,
        submission_link: d.submission_link,
        employee: d.employee_profiles,
        mission: {
          id: d.job_briefs.id,
          title: d.job_briefs.title,
          description: d.job_briefs.description,
          deadline: d.job_briefs.deadline,
          deadline_date: d.job_briefs.deadline_date,
          status: 'pending_review',
          rewardExp: d.job_briefs.reward_exp,
          rewardRVC: d.job_briefs.reward_rvc
        }
      })))
    }

    setIsLoading(false)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    
    const payload = {
      id: 'brief-' + Date.now(),
      title: newMission.title,
      description: newMission.description,
      deadline: newMission.deadline,
      deadline_date: newMission.deadline_date,
      reward_exp: parseInt(newMission.reward_exp.replace(/\./g, ''), 10) || 0,
      reward_rvc: parseInt(newMission.reward_rvc.replace(/\./g, ''), 10) || 0,
      target_type: newMission.target_type,
      target_category: newMission.target_type === 'category' ? newMission.target_category : null,
      target_position_id: newMission.target_type === 'position' ? newMission.target_position_id : null,
      target_employee_id: newMission.target_type === 'individual' ? newMission.target_employee_id : null,
      created_by: profile?.id
    }
    
    const { error } = await supabase.from('job_briefs').insert([payload])
    if (error) {
      await showAlert('Error creating mission: ' + error.message, 'Error')
      console.error(error)
    } else {
      setIsCreating(false)
      setNewMission({ 
        title: '', description: '', deadline: '', deadline_date: '', reward_exp: '100', reward_rvc: '10',
        target_type: 'global', target_category: '', target_position_id: '', target_employee_id: ''
      })
      
      // Notify users
      let targetUserIds: string[] | 'all' = 'all';
      if (payload.target_type === 'individual' && payload.target_employee_id) {
        targetUserIds = [payload.target_employee_id];
      } else if (payload.target_type === 'position' && payload.target_position_id) {
        // Find employees with this position
        const { data: emps } = await supabase.from('employee_profiles').select('id, job_positions(id)').eq('is_approved', true);
        if (emps) {
          targetUserIds = emps.filter(e => {
            const pos = Array.isArray(e.job_positions) ? e.job_positions[0] : e.job_positions;
            return pos && pos.id === payload.target_position_id;
          }).map(e => e.id);
        }
      }
      sendPushNotification(
        targetUserIds,
        'Misi Baru Tersedia! 🚀',
        `${payload.title} siap untuk dikerjakan. Dapatkan RVC tambahan sekarang!`,
        '/missions'
      );

      await fetchData()
    }
    setIsLoading(false)
  }

  const handleApprove = async (sub: PendingSubmission) => {
    // 1. Update status to completed
    const { error: updateError } = await supabase
      .from('employee_mission_progress')
      .update({ status: 'completed', completed_at: new Date().toISOString() })
      .match({ employee_id: sub.employee_id, mission_id: sub.mission_id })

    if (updateError) {
      await showAlert('Error updating mission status: ' + updateError.message, 'Error')
      return
    }

    // 2. Fetch current EXP and RVC
    const { data: profile, error: profileError } = await supabase.from('employee_profiles').select('current_exp, total_rvc').eq('id', sub.employee_id).single()
    
    if (profileError) {
      await showAlert('Error fetching profile: ' + profileError.message, 'Error')
      return
    }

    if (profile) {
      // 3. Add rewards via RPC to safely bypass RLS
      const { error: rewardError } = await supabase.rpc('admin_give_bonus', {
        target_employee: sub.employee_id,
        amount: sub.mission.rewardRVC
      })
      
      if (rewardError) {
        await showAlert('Error adding RVC reward: ' + rewardError.message, 'Error')
      }

      // 4. Update EXP separately
      const { error: expError } = await supabase
        .from('employee_profiles')
        .update({
          current_exp: profile.current_exp + sub.mission.rewardExp
        })
        .eq('id', sub.employee_id)
        
      if (expError) {
        await showAlert('Error adding EXP reward: ' + expError.message, 'Error')
      }
    }

    // Refresh
    setSubmissions((prev: PendingSubmission[]) => prev.filter((s: PendingSubmission) => s.employee_id !== sub.employee_id || s.mission_id !== sub.mission_id))
  }

  const handleDeleteMission = async (id: string) => {
    if (!await showConfirm('Are you sure you want to delete this mission?', 'Delete Mission')) return
    const { error } = await supabase.from('job_briefs').delete().eq('id', id)
    if (error) {
      await showAlert('Error deleting mission: ' + error.message, 'Error')
      return
    }
    setMissions((prev: JobBrief[]) => prev.filter((m: JobBrief) => m.id !== id))
  }

  if (isLoading && !missions.length) return <div>Loading...</div>

  return (
    <div className="space-y-12">
      <div>
        <h1 className="font-(--font-display) text-3xl text-white">Mission Management</h1>
        <p className="mt-2 text-sm text-white/60">Create job briefs and review employee submissions.</p>
      </div>

      {submissions.length > 0 && (
        <div className="rounded-3xl border border-blue-500/20 bg-blue-500/5 p-6 sm:p-8">
          <h2 className="mb-6 text-sm font-semibold tracking-widest text-blue-400 uppercase">
            Pending Approvals ({submissions.length})
          </h2>
          <div className="space-y-4">
            {submissions.map((sub: PendingSubmission, idx: number) => (
              <div key={idx} className="flex flex-col gap-4 md:flex-row md:items-center justify-between rounded-2xl bg-black/40 p-4 border border-white/5">
                <div>
                  <p className="font-medium text-white">{sub.employee.name} <span className="text-white/40 font-normal">({sub.employee.email})</span></p>
                  <p className="text-xs text-[#d0b06f] mt-1">Submitted: {sub.mission.title}</p>
                  <a href={sub.submission_link} target="_blank" rel="noreferrer" className="text-xs text-blue-400 underline mt-2 block">
                    View Work
                  </a>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right hidden md:block">
                    <p className="text-xs text-green-400">+{sub.mission.rewardExp} EXP</p>
                    <p className="text-xs text-[#d0b06f]">+RVC {sub.mission.rewardRVC}</p>
                  </div>
                  <button 
                    onClick={() => handleApprove(sub)}
                    className="rounded-lg bg-green-500/10 px-6 py-3 text-sm font-semibold text-green-400 hover:bg-green-500/20 transition-colors whitespace-nowrap"
                  >
                    Approve & Pay
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-sm font-semibold tracking-widest text-white/80 uppercase">
            Job Briefs
          </h2>
          <button 
            onClick={() => setIsCreating(!isCreating)}
            className="text-xs text-[#d0b06f] hover:underline"
          >
            {isCreating ? 'Cancel' : '+ Create Mission'}
          </button>
        </div>

        {isCreating && (
          <form onSubmit={handleCreate} className="mb-8 rounded-2xl bg-black/40 p-6 border border-[#d0b06f]/30 space-y-4">
            <div>
              <label className="block text-xs text-white/60 mb-2">Mission Title</label>
              <input required type="text" value={newMission.title} onChange={e => setNewMission({...newMission, title: e.target.value})} className="w-full rounded-lg bg-black/60 border border-white/10 px-4 py-2 text-white outline-none focus:border-[#d0b06f]" />
            </div>
            <div>
              <label className="block text-xs text-white/60 mb-2">Description</label>
              <textarea required rows={3} value={newMission.description} onChange={e => setNewMission({...newMission, description: e.target.value})} className="w-full rounded-lg bg-black/60 border border-white/10 px-4 py-2 text-white outline-none focus:border-[#d0b06f]" />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-white/10 pt-4">
              <div>
                <label className="block text-xs text-white/60 mb-2">Assign To (Target Type)</label>
                <CustomSelect 
                  value={newMission.target_type} 
                  onChange={val => setNewMission({...newMission, target_type: val})} 
                  options={[
                    { label: 'Everyone (Global)', value: 'global' },
                    { label: 'Specific Department', value: 'category' },
                    { label: 'Specific Position', value: 'position' },
                    { label: 'Specific Employee', value: 'individual' }
                  ]}
                  className="w-full"
                />
              </div>
              
              {newMission.target_type === 'category' && (
                <div>
                  <label className="block text-xs text-white/60 mb-2">Select Department</label>
                  <CustomSelect 
                    required 
                    value={newMission.target_category} 
                    onChange={val => setNewMission({...newMission, target_category: val})} 
                    options={[
                      { label: '-- Choose --', value: '' },
                      { label: 'C-Suite', value: 'C-Suite' },
                      { label: 'Management', value: 'Management' },
                      { label: 'Operational', value: 'Operational' }
                    ]}
                    className="w-full"
                  />
                </div>
              )}
              {newMission.target_type === 'position' && (
                <div>
                  <label className="block text-xs text-white/60 mb-2">Select Position</label>
                  <CustomSelect 
                    required 
                    value={newMission.target_position_id} 
                    onChange={val => setNewMission({...newMission, target_position_id: val})} 
                    options={[
                      { label: '-- Choose --', value: '' },
                      ...positions.map((p: JobPosition) => ({ label: `${p.category} - ${p.title}`, value: p.id }))
                    ]}
                    className="w-full"
                  />
                </div>
              )}
              {newMission.target_type === 'individual' && (
                <div>
                  <label className="block text-xs text-white/60 mb-2">Select Employee</label>
                  <CustomSelect 
                    required 
                    value={newMission.target_employee_id} 
                    onChange={val => setNewMission({...newMission, target_employee_id: val})} 
                    options={[
                      { label: '-- Choose --', value: '' },
                      ...employees.map((e: {id: string, name: string}) => ({ label: e.name, value: e.id }))
                    ]}
                    className="w-full"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-4">
              <div>
                <label className="block text-xs text-white/60 mb-2">Deadline (Text)</label>
                <input required type="text" placeholder="e.g. 2 Days" value={newMission.deadline} onChange={e => setNewMission({...newMission, deadline: e.target.value})} className="w-full rounded-lg bg-black/60 border border-white/10 px-4 py-2 text-white outline-none focus:border-[#d0b06f]" />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-2">Deadline Date (For Calendar)</label>
                <CustomDatePicker 
                  required 
                  value={newMission.deadline_date} 
                  onChange={val => setNewMission({...newMission, deadline_date: val})} 
                  className="w-full" 
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-2">Reward EXP</label>
                <input required type="text" value={newMission.reward_exp} onChange={e => {
                  const raw = e.target.value.replace(/[^0-9]/g, '')
                  setNewMission({...newMission, reward_exp: raw ? parseInt(raw, 10).toLocaleString('id-ID') : ''})
                }} className="w-full rounded-lg bg-black/60 border border-white/10 px-4 py-2 text-white outline-none focus:border-[#d0b06f]" />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-2">Reward RVC</label>
                <input required type="text" value={newMission.reward_rvc} onChange={e => {
                  const raw = e.target.value.replace(/[^0-9]/g, '')
                  setNewMission({...newMission, reward_rvc: raw ? parseInt(raw, 10).toLocaleString('id-ID') : ''})
                }} className="w-full rounded-lg bg-black/60 border border-white/10 px-4 py-2 text-white outline-none focus:border-[#d0b06f]" />
              </div>
            </div>
            <button type="submit" className="mt-4 rounded-lg bg-[#d0b06f] px-6 py-2 text-sm font-semibold text-black hover:bg-[#d0b06f]/80">Save Mission</button>
          </form>
        )}

        <div className="space-y-4">
          {missions.map((mission: JobBrief) => (
            <div key={mission.id} className="p-4 rounded-2xl bg-black/20 border border-white/5 flex justify-between items-start">
              <div>
                <h4 className="font-semibold text-white mb-1">{mission.title}</h4>
                <p className="text-xs text-white/50 mb-2">{mission.description}</p>
                <div className="flex gap-3 mt-2">
                  <span className="text-[10px] tracking-wider text-green-400 bg-green-400/10 px-2 py-1 rounded-md">+{mission.rewardExp} EXP</span>
                  <span className="text-[10px] tracking-wider text-[#d0b06f] bg-[#d0b06f]/10 px-2 py-1 rounded-md">+RVC {mission.rewardRVC}</span>
                  
                  {mission.targetType !== 'global' && (
                    <span className="text-[10px] tracking-wider text-blue-400 bg-blue-400/10 px-2 py-1 rounded-md uppercase">
                      Target: {mission.targetType}
                    </span>
                  )}
                </div>
              </div>
              <button onClick={() => handleDeleteMission(mission.id)} className="text-xs text-red-400 hover:underline">Delete</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
