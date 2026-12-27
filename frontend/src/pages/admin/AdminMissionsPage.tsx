import { useState, useEffect } from 'react'
import { Plus, Trash, ArrowSquareOut, Check } from '@phosphor-icons/react'
import { supabase } from '../../services/supabase'
import type { JobPosition, JobBrief } from '../../types/member'
import { useUI } from '../../context/UIContext'
import { useMember } from '../../context/MemberContext'
import { sendPushNotification } from '../../services/notify'
import { CustomSelect } from '../../components/ui/CustomSelect'

type PendingSubmission = {
  employee_id: string
  mission_id: string
  submission_link: string
  employee: { name: string; email: string }
  mission: JobBrief
}

export function AdminMissionsPage() {
  const { showAlert, showConfirm } = useUI()
  const [missions, setMissions] = useState<JobBrief[]>([])
  const [submissions, setSubmissions] = useState<PendingSubmission[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [isCreating, setIsCreating] = useState(false)
  const [newMission, setNewMission] = useState({
    title: '',
    description: '',
    deadline: '',
    deadline_date: '',
    reward_exp: '100',
    reward_idr: '50.000',
    target_type: 'global',
    target_category: '',
    target_position_id: '',
    target_employee_id: '',
  })
  const { profile } = useMember()

  const [positions, setPositions] = useState<JobPosition[]>([])
  const [employees, setEmployees] = useState<{ id: string; name: string }[]>([])

  useEffect(() => {
    void fetchData()
    void fetchTargetData()
  }, [])

  const fetchTargetData = async () => {
    const [posRes, empRes] = await Promise.all([
      supabase.from('job_positions').select('*').order('category').order('title'),
      supabase.from('employee_profiles').select('id, name').eq('is_approved', true).neq('app_role', 'client').order('name'),
    ])
    if (posRes.data) setPositions(posRes.data)
    if (empRes.data) setEmployees(empRes.data)
  }

  const fetchData = async () => {
    setIsLoading(true)

    const { data: briefs } = await supabase.from('job_briefs').select('*')
    if (briefs) {
      setMissions(
        briefs.map((b) => ({
          id: b.id,
          title: b.title,
          description: b.description,
          deadline: b.deadline,
          deadline_date: b.deadline_date,
          status: 'available',
          rewardExp: b.reward_exp,
          rewardIdr: Number(b.reward_rvc || 0),
          targetType: b.target_type,
          targetCategory: b.target_category,
          targetPositionId: b.target_position_id,
          targetEmployeeId: b.target_employee_id,
          createdBy: b.created_by,
        }))
      )
    }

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
      setSubmissions(
        pendingData.map((d: any) => ({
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
            rewardIdr: Number(d.job_briefs.reward_rvc || 0),
          },
        }))
      )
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
      reward_rvc: parseInt(newMission.reward_idr.replace(/\./g, ''), 10) || 0,
      target_type: newMission.target_type,
      target_category: newMission.target_type === 'category' ? newMission.target_category : null,
      target_position_id:
        newMission.target_type === 'position' ? newMission.target_position_id : null,
      target_employee_id:
        newMission.target_type === 'individual' ? newMission.target_employee_id : null,
      created_by: profile?.id,
    }

    const { error } = await supabase.from('job_briefs').insert([payload])
    if (error) {
      await showAlert('Gagal membuat misi: ' + error.message, 'Error')
    } else {
      setIsCreating(false)
      setNewMission({
        title: '',
        description: '',
        deadline: '',
        deadline_date: '',
        reward_exp: '100',
        reward_idr: '50.000',
        target_type: 'global',
        target_category: '',
        target_position_id: '',
        target_employee_id: '',
      })

      let targetUserIds: string[] | 'all' = 'all'
      if (payload.target_type === 'individual' && payload.target_employee_id) {
        targetUserIds = [payload.target_employee_id]
      } else if (payload.target_type === 'position' && payload.target_position_id) {
        const { data: emps } = await supabase
          .from('employee_profiles')
          .select('id, job_positions(id)')
          .eq('is_approved', true)
          .neq('app_role', 'client')
        if (emps) {
          targetUserIds = emps
            .filter((emp) => {
              const pos = Array.isArray(emp.job_positions)
                ? emp.job_positions[0]
                : emp.job_positions
              return pos && pos.id === payload.target_position_id
            })
            .map((emp) => emp.id)
        }
      }
      sendPushNotification(
        targetUserIds,
        'Misi Baru Tersedia!',
        `${payload.title} siap untuk dikerjakan. Dapatkan insentif Rp ${payload.reward_rvc.toLocaleString('id-ID')} sekarang!`,
        '/missions'
      )

      await fetchData()
    }
    setIsLoading(false)
  }

  const handleApprove = async (sub: PendingSubmission) => {
    const { error: updateError } = await supabase
      .from('employee_mission_progress')
      .update({ status: 'completed', completed_at: new Date().toISOString() })
      .match({ employee_id: sub.employee_id, mission_id: sub.mission_id })

    if (updateError) {
      await showAlert('Gagal memperbarui status misi: ' + updateError.message, 'Error')
      return
    }

    const { data: empProfile, error: profileError } = await supabase
      .from('employee_profiles')
      .select('current_exp, total_rvc')
      .eq('id', sub.employee_id)
      .single()

    if (profileError) {
      await showAlert('Gagal mengambil profil karyawan: ' + profileError.message, 'Error')
      return
    }

    if (empProfile) {
      const { error: rewardError } = await supabase.rpc('admin_give_bonus', {
        target_employee: sub.employee_id,
        amount: sub.mission.rewardIdr,
      })
      if (rewardError) {
        await showAlert('Gagal menambah saldo Rupiah: ' + rewardError.message, 'Error')
      }

      const { error: expError } = await supabase
        .from('employee_profiles')
        .update({ current_exp: empProfile.current_exp + sub.mission.rewardExp })
        .eq('id', sub.employee_id)
      if (expError) {
        await showAlert('Gagal menambah EXP: ' + expError.message, 'Error')
      }
    }

    setSubmissions((prev) =>
      prev.filter((s) => s.employee_id !== sub.employee_id || s.mission_id !== sub.mission_id)
    )
  }

  const handleDeleteMission = async (id: string) => {
    const ok = await showConfirm('Hapus misi ini secara permanen?', 'Hapus Misi')
    if (!ok) return
    const { error } = await supabase.from('job_briefs').delete().eq('id', id)
    if (error) {
      await showAlert('Gagal menghapus misi: ' + error.message, 'Error')
      return
    }
    setMissions((prev) => prev.filter((m) => m.id !== id))
  }

  if (isLoading && !missions.length) {
    return (
      <div className="flex min-h-[240px] items-center justify-center text-sm text-[#4B4B52]">
        Memuat daftar misi...
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 pb-16">
      {/* HEADER */}
      <header className="flex flex-col justify-between gap-5 border-b border-[#0B0B0D]/10 pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold text-[#4B4B52]">Panel Kontrol Operasional</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B0B0D] sm:text-3xl">
            Mission Management
          </h1>
          <p className="mt-1 text-xs text-[#4B4B52]">
            Buat job brief penugasan dan tinjau hasil pekerjaan karyawan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <div>
            <p className="text-2xl font-bold tabular-nums text-[#0B0B0D]">{missions.length}</p>
            <p className="text-xs text-[#4B4B52]">Total misi</p>
          </div>
          <div className="hidden h-8 w-px bg-[#0B0B0D]/12 sm:block" aria-hidden="true" />
          <div>
            <p className="text-2xl font-bold tabular-nums text-[#0B0B0D]">{submissions.length}</p>
            <p className="text-xs text-[#4B4B52]">Menunggu review</p>
          </div>
          <button
            type="button"
            onClick={() => setIsCreating(!isCreating)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A]"
          >
            <Plus size={15} weight="bold" aria-hidden="true" />
            {isCreating ? 'Tutup Form' : 'Buat Misi'}
          </button>
        </div>
      </header>

      {/* PENDING APPROVALS */}
      {submissions.length > 0 && (
        <section className="rounded-xl border border-[#0B0B0D]/15 bg-white p-6">
          <h2 className="mb-4 text-sm font-bold text-[#0B0B0D]">
            Menunggu Persetujuan ({submissions.length})
          </h2>
          <div className="divide-y divide-[#0B0B0D]/8">
            {submissions.map((sub, idx) => (
              <div
                key={idx}
                className="flex flex-col justify-between gap-4 py-4 first:pt-0 last:pb-0 md:flex-row md:items-center"
              >
                <div>
                  <p className="text-sm font-bold text-[#0B0B0D]">
                    {sub.employee.name}{' '}
                    <span className="font-normal text-[#4B4B52]">({sub.employee.email})</span>
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[#4B4B52]">
                    Misi: {sub.mission.title}
                  </p>
                  <a
                    href={sub.submission_link}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0B0B0D] underline underline-offset-2"
                  >
                    Lihat Hasil Kerja
                    <ArrowSquareOut size={13} weight="bold" aria-hidden="true" />
                  </a>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-xs font-semibold text-[#065F46]">
                      +{sub.mission.rewardExp} EXP
                    </p>
                    <p className="text-xs font-bold tabular-nums text-[#0B0B0D]">
                      +Rp {sub.mission.rewardIdr.toLocaleString('id-ID')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleApprove(sub)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-[#27272A]"
                  >
                    <Check size={14} weight="bold" aria-hidden="true" />
                    Approve &amp; Bayar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* CREATE MISSION FORM */}
      {isCreating && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-xl border border-[#0B0B0D]/15 bg-white p-6"
        >
          <h2 className="text-sm font-bold text-[#0B0B0D]">Buat Job Brief Baru</h2>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="m-title" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Judul Misi
              </label>
              <input
                id="m-title"
                required
                type="text"
                value={newMission.title}
                onChange={(e) => setNewMission({ ...newMission, title: e.target.value })}
                placeholder="Contoh: Audit Landing Page Klien"
                className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="m-target" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Target Penugasan
              </label>
              <CustomSelect
                id="m-target"
                value={newMission.target_type}
                onChange={(val) => setNewMission({ ...newMission, target_type: val })}
                options={[
                  { value: 'global', label: 'Semua Karyawan (Global)' },
                  { value: 'category', label: 'Departemen Tertentu' },
                  { value: 'position', label: 'Jabatan Tertentu' },
                  { value: 'individual', label: 'Karyawan Tertentu' },
                ]}
              />
            </div>
          </div>

          {newMission.target_type === 'category' && (
            <div>
              <label htmlFor="m-cat" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Pilih Departemen
              </label>
              <CustomSelect
                id="m-cat"
                required
                value={newMission.target_category}
                onChange={(val) => setNewMission({ ...newMission, target_category: val })}
                placeholder="Pilih departemen..."
                options={[
                  { value: 'C-Suite', label: 'C-Suite' },
                  { value: 'Management', label: 'Management' },
                  { value: 'Operational', label: 'Operational' },
                ]}
              />
            </div>
          )}

          {newMission.target_type === 'position' && (
            <div>
              <label htmlFor="m-pos" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Pilih Jabatan
              </label>
              <CustomSelect
                id="m-pos"
                required
                value={newMission.target_position_id}
                onChange={(val) => setNewMission({ ...newMission, target_position_id: val })}
                placeholder="Pilih jabatan..."
                options={positions.map((p) => ({
                  value: p.id,
                  label: p.title,
                  sublabel: p.category,
                }))}
              />
            </div>
          )}

          {newMission.target_type === 'individual' && (
            <div>
              <label htmlFor="m-emp" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Pilih Karyawan
              </label>
              <CustomSelect
                id="m-emp"
                required
                value={newMission.target_employee_id}
                onChange={(val) => setNewMission({ ...newMission, target_employee_id: val })}
                placeholder="Pilih karyawan..."
                options={employees.map((emp) => ({
                  value: emp.id,
                  label: emp.name,
                }))}
              />
            </div>
          )}

          <div>
            <label htmlFor="m-desc" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
              Deskripsi &amp; Objektif
            </label>
            <textarea
              id="m-desc"
              required
              rows={3}
              value={newMission.description}
              onChange={(e) => setNewMission({ ...newMission, description: e.target.value })}
              className="w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] p-3.5 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="m-dl" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Label Tenggat
              </label>
              <input
                id="m-dl"
                required
                type="text"
                placeholder="Contoh: 2 Hari"
                value={newMission.deadline}
                onChange={(e) => setNewMission({ ...newMission, deadline: e.target.value })}
                className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="m-dldate" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Tanggal Tenggat
              </label>
              <input
                id="m-dldate"
                required
                type="date"
                value={newMission.deadline_date}
                onChange={(e) => setNewMission({ ...newMission, deadline_date: e.target.value })}
                className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="m-exp" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Reward EXP
              </label>
              <input
                id="m-exp"
                required
                type="text"
                value={newMission.reward_exp}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9]/g, '')
                  setNewMission({
                    ...newMission,
                    reward_exp: raw ? parseInt(raw, 10).toLocaleString('id-ID') : '',
                  })
                }}
                className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm font-semibold tabular-nums text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="m-idr" className="mb-1.5 block text-xs font-semibold text-[#4B4B52]">
                Insentif (Rp)
              </label>
              <input
                id="m-idr"
                required
                type="text"
                value={newMission.reward_idr}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9]/g, '')
                  setNewMission({
                    ...newMission,
                    reward_idr: raw ? parseInt(raw, 10).toLocaleString('id-ID') : '',
                  })
                }}
                className="min-h-[42px] w-full rounded-lg border border-[#0B0B0D]/18 bg-[#F6F6F5] px-3.5 text-sm font-semibold tabular-nums text-[#0B0B0D] focus:border-[#0B0B0D] focus:bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="min-h-[40px] rounded-lg border border-[#0B0B0D]/18 bg-white px-4 text-xs font-semibold text-[#0B0B0D] hover:bg-[#F6F6F5]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#0B0B0D] px-5 text-xs font-bold text-white hover:bg-[#27272A]"
            >
              Simpan Misi
            </button>
          </div>
        </form>
      )}

      {/* JOB BRIEFS LIST */}
      <section className="rounded-xl border border-[#0B0B0D]/10 bg-white p-6">
        <h2 className="mb-4 text-sm font-bold text-[#0B0B0D]">Daftar Job Briefs ({missions.length})</h2>
        {missions.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#4B4B52]">Belum ada misi yang dibuat.</p>
        ) : (
          <div className="divide-y divide-[#0B0B0D]/8">
            {missions.map((mission) => (
              <div
                key={mission.id}
                className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-[#0B0B0D]">{mission.title}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-[#4B4B52]">{mission.description}</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <span className="rounded bg-[#F6F6F5] px-2 py-0.5 text-[11px] font-bold text-[#0B0B0D]">
                      +{mission.rewardExp} EXP
                    </span>
                    <span className="rounded bg-[#0B0B0D] px-2 py-0.5 text-[11px] font-bold tabular-nums text-white">
                      +Rp {mission.rewardIdr.toLocaleString('id-ID')}
                    </span>
                    {mission.targetType && mission.targetType !== 'global' && (
                      <span className="rounded border border-[#0B0B0D]/15 bg-white px-2 py-0.5 text-[11px] font-semibold uppercase text-[#4B4B52]">
                        Target: {mission.targetType}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteMission(mission.id)}
                  aria-label={`Hapus misi ${mission.title}`}
                  className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg border border-[#0B0B0D]/12 bg-white text-[#4B4B52] hover:border-[#991B1B]/30 hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                >
                  <Trash size={14} weight="bold" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
