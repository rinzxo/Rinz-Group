import { useState, useEffect } from 'react'
import { supabase } from '../../services/supabase'
import type { JobPosition } from '../../types/member'
import { useUI } from '../../context/UIContext'
import { CustomSelect } from '../../components/ui/CustomSelect'

export function AdminPositionsPage() {
  const { showAlert, showConfirm } = useUI()
  const [positions, setPositions] = useState<JobPosition[]>([])
  const [pendingEdits, setPendingEdits] = useState<Record<string, {salary: string, max: string}>>({})
  const [isLoading, setIsLoading] = useState(true)
  
  // New position state
  const [isAdding, setIsAdding] = useState(false)
  const [newPosTitle, setNewPosTitle] = useState('')
  const [newPosCategory, setNewPosCategory] = useState('')
  const [isCreatingCategory, setIsCreatingCategory] = useState(false)
  const [isAddingSubmit, setIsAddingSubmit] = useState(false)

  useEffect(() => {
    fetchPositions()
  }, [])

  const fetchPositions = async () => {
    setIsLoading(true)
    const { data } = await supabase.from('job_positions').select('*').order('category').order('title')
    if (data) setPositions(data as JobPosition[])
    setIsLoading(false)
  }

  const toggleDelegation = async (id: string, currentVal: boolean) => {
    await supabase.from('job_positions').update({ can_assign_missions: !currentVal }).eq('id', id)
    setPositions(prev => prev.map(p => p.id === id ? { ...p, can_assign_missions: !currentVal } : p))
  }

  const handleAddPosition = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newPosTitle.trim() || !newPosCategory.trim()) return
    setIsAddingSubmit(true)
    
    const { data, error } = await supabase.from('job_positions').insert([{
      title: newPosTitle.trim(),
      category: newPosCategory.trim(),
      can_assign_missions: false,
      salary_rvc: 0,
      max_rvc: 0
    }]).select().single()

    setIsAddingSubmit(false)
    if (error) {
      await showAlert('Error adding position: ' + error.message, 'Error')
    } else if (data) {
      setPositions(prev => [...prev, data as JobPosition])
      setNewPosTitle('')
      setNewPosCategory('')
      setIsCreatingCategory(false)
      setIsAdding(false)
    }
  }

  const handleUpdateSalary = async (id: string) => {
    const edits = pendingEdits[id]
    if (!edits) return
    
    const parsedSalary = parseInt(edits.salary.replace(/\./g, ''), 10) || 0
    const parsedMax = parseInt(edits.max.replace(/\./g, ''), 10) || 0

    if (!await showConfirm('Are you sure you want to update the salary and cap for this position?', 'Update Salary')) return

    const { error } = await supabase.from('job_positions').update({ salary_rvc: parsedSalary, max_rvc: parsedMax }).eq('id', id)
    
    if (error) {
      await showAlert('Error saving salary: ' + error.message, 'Error')
      return
    }

    setPositions(prev => prev.map(p => p.id === id ? { ...p, salary_rvc: parsedSalary, max_rvc: parsedMax } : p))
    setPendingEdits(prev => { const next = {...prev}; delete next[id]; return next })
    await showAlert('Position settings updated!', 'Success')
  }

  const handleEditChange = (id: string, field: 'salary' | 'max', value: string) => {
    const raw = value.replace(/[^0-9]/g, '')
    const formatted = raw ? parseInt(raw, 10).toLocaleString('id-ID') : ''
    
    setPendingEdits(prev => {
      const current = prev[id] || { 
        salary: (positions.find(p => p.id === id)?.salary_rvc || 0).toLocaleString('id-ID'), 
        max: (positions.find(p => p.id === id)?.max_rvc || 0).toLocaleString('id-ID') 
      }
      return { ...prev, [id]: { ...current, [field]: formatted } }
    })
  }

  if (isLoading && !positions.length) return <div>Loading...</div>

  // Dynamically extract unique categories from positions array, keeping a fallback if empty
  const categories = positions.length > 0 
    ? Array.from(new Set(positions.map(p => p.category)))
    : ['C-Suite', 'Management', 'Operational']

  return (
    <div className="space-y-12">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="font-(--font-display) text-3xl text-white">Delegation & Roles</h1>
          <p className="mt-2 text-sm text-white/60">Manage permissions, base salaries (earned via missions), and maximum RVC limits for each position.</p>
        </div>
        <button 
          onClick={() => {
            setIsAdding(true)
            setNewPosCategory(categories.length > 0 ? categories[0] : '')
            setIsCreatingCategory(false)
          }}
          className="rounded-xl bg-[#d0b06f] px-6 py-3 text-sm font-bold text-black transition-transform hover:scale-105 active:scale-95"
        >
          + Add Position
        </button>
      </div>

      {isAdding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <form onSubmit={handleAddPosition} className="w-full max-w-md rounded-3xl border border-[#d0b06f]/30 bg-[#1a1a1a] p-6 sm:p-8 space-y-6 shadow-2xl relative">
            <button 
              type="button"
              onClick={() => setIsAdding(false)}
              className="absolute top-6 right-6 text-white/50 hover:text-white"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
            
            <h2 className="text-lg font-semibold tracking-widest text-[#d0b06f] uppercase border-b border-white/10 pb-4">Add New Position</h2>
            
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-white/60 mb-2">Position Title</label>
                <input 
                  required
                  type="text" 
                  value={newPosTitle}
                  onChange={e => setNewPosTitle(e.target.value)}
                  placeholder="e.g. Graphic Designer"
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none focus:border-[#d0b06f]"
                />
              </div>
              
              <div>
                <label className="block text-xs font-medium text-white/60 mb-2">Category</label>
                {!isCreatingCategory ? (
                  <CustomSelect
                    required
                    value={newPosCategory}
                    onChange={(val) => {
                      if (val === '___NEW___') {
                        setIsCreatingCategory(true)
                        setNewPosCategory('')
                      } else {
                        setNewPosCategory(val)
                      }
                    }}
                    options={[
                      ...categories.map(cat => ({ label: cat, value: cat })),
                      { label: '+ Create New Category...', value: '___NEW___' }
                    ]}
                    placeholder="Select Category"
                  />
                ) : (
                  <div className="flex gap-2">
                    <input 
                      required
                      autoFocus
                      type="text" 
                      value={newPosCategory}
                      onChange={e => setNewPosCategory(e.target.value)}
                      placeholder="e.g. Marketing"
                      className="flex-1 rounded-xl border border-[#d0b06f]/50 bg-black/40 px-4 py-3 text-sm text-white outline-none focus:border-[#d0b06f]"
                    />
                    <button 
                      type="button"
                      onClick={() => {
                        setIsCreatingCategory(false)
                        setNewPosCategory(categories.length > 0 ? categories[0] : '')
                      }}
                      className="rounded-xl border border-white/10 bg-white/5 px-4 text-xs text-white/60 hover:bg-white/10"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
            
            <div className="pt-4 border-t border-white/10">
              <button
                type="submit"
                disabled={isAddingSubmit || !newPosTitle.trim() || !newPosCategory.trim()}
                className="w-full rounded-xl bg-[#d0b06f] px-8 py-4 text-sm font-bold text-black transition-colors hover:bg-[#b39556] disabled:opacity-50"
              >
                {isAddingSubmit ? 'Saving...' : 'Save Position'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-8">
        {categories.map(cat => (
          <div key={cat} className="rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
            <h2 className="text-sm font-semibold tracking-widest text-[#d0b06f] uppercase mb-6">
              {cat}
            </h2>
            <div className="space-y-4">
              {positions.filter(p => p.category === cat).map(pos => (
                <div key={pos.id} className="flex flex-col md:flex-row gap-6 p-6 rounded-2xl bg-black/20 border border-white/5">
                  <div className="flex-1">
                    <h3 className="font-semibold text-white">{pos.title}</h3>
                    <p className="text-xs text-white/40 mt-1">ID: {pos.id}</p>
                    
                    <div className="flex items-center gap-4 mt-6">
                      <span className="text-xs font-medium text-white/60">Can Assign Missions?</span>
                      <button
                        onClick={() => toggleDelegation(pos.id, pos.can_assign_missions || false)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                          pos.can_assign_missions ? 'bg-green-500' : 'bg-white/10'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            pos.can_assign_missions ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                  
                  <div className="flex-1 space-y-4">
                    <div>
                      <label className="block text-xs text-white/60 mb-1">Base Salary (RVC)</label>
                      <input 
                        type="text" 
                        value={pendingEdits[pos.id]?.salary ?? (pos.salary_rvc ? pos.salary_rvc.toLocaleString('id-ID') : '')}
                        onChange={(e) => handleEditChange(pos.id, 'salary', e.target.value)}
                        className="w-full rounded-lg bg-black/60 border border-white/10 px-4 py-2 text-white outline-none focus:border-[#d0b06f]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-white/60 mb-1">Max RVC Cap (0 = No limit)</label>
                      <input 
                        type="text" 
                        value={pendingEdits[pos.id]?.max ?? (pos.max_rvc ? pos.max_rvc.toLocaleString('id-ID') : '')}
                        onChange={(e) => handleEditChange(pos.id, 'max', e.target.value)}
                        className="w-full rounded-lg bg-black/60 border border-white/10 px-4 py-2 text-white outline-none focus:border-[#d0b06f]"
                      />
                    </div>
                    {pendingEdits[pos.id] && (
                      <button 
                        onClick={() => handleUpdateSalary(pos.id)}
                        className="w-full mt-2 rounded-lg bg-[#d0b06f]/20 py-2 text-xs font-semibold tracking-widest text-[#d0b06f] uppercase transition-colors hover:bg-[#d0b06f]/30"
                      >
                        Save Settings
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
