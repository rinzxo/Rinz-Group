import { useState, useEffect } from 'react'
import { supabase } from '../../services/supabase'
import type { PositionGuide, JobPosition } from '../../types/member'
import { useUI } from '../../context/UIContext'
import { CustomSelect } from '../../components/ui/CustomSelect'

export function AdminGuidesPage() {
  const { showAlert, showConfirm } = useUI()
  const [positions, setPositions] = useState<JobPosition[]>([])
  const [selectedPositionId, setSelectedPositionId] = useState<string>('')
  
  const [guides, setGuides] = useState<PositionGuide[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [isCreating, setIsCreating] = useState(false)
  const [newGuide, setNewGuide] = useState({ title: '', content: '', order_idx: 0 })

  useEffect(() => {
    fetchPositions()
  }, [])

  useEffect(() => {
    if (selectedPositionId) {
      fetchGuides(selectedPositionId)
    } else {
      setGuides([])
    }
  }, [selectedPositionId])

  const fetchPositions = async () => {
    const { data } = await supabase.from('job_positions').select('*').order('category').order('title')
    if (data) {
      setPositions(data)
      if (data.length > 0) setSelectedPositionId(data[0].id)
    }
    setIsLoading(false)
  }

  const fetchGuides = async (posId: string) => {
    setIsLoading(true)
    const { data } = await supabase.from('position_guides').select('*').eq('position_id', posId).order('order_idx')
    if (data) setGuides(data as PositionGuide[])
    setIsLoading(false)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedPositionId) return

    setIsLoading(true)
    const { error } = await supabase.from('position_guides').insert([{
      position_id: selectedPositionId,
      title: newGuide.title,
      content: newGuide.content,
      order_idx: newGuide.order_idx
    }])
    
    if (error) {
      await showAlert('Error creating guide: ' + error.message, 'Error')
      console.error(error)
    } else {
      setIsCreating(false)
      setNewGuide({ title: '', content: '', order_idx: guides.length + 1 })
      await fetchGuides(selectedPositionId)
    }
    setIsLoading(false)
  }

  const handleDelete = async (id: string) => {
    if (!await showConfirm('Are you sure you want to delete this guide?', 'Delete Guide')) return
    await supabase.from('position_guides').delete().eq('id', id)
    setGuides(prev => prev.filter(g => g.id !== id))
  }

  if (isLoading && !positions.length) return <div>Loading...</div>

  return (
    <div className="space-y-12">
      <div>
        <h1 className="font-(--font-display) text-3xl text-white">Panduan Jabatan</h1>
        <p className="mt-2 text-sm text-white/60">Manage job guides (SOPs) for each position in the company.</p>
      </div>

      <div className="rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
          <div className="flex items-center gap-4">
            <h2 className="text-sm font-semibold tracking-widest text-white/80 uppercase">
              Select Position:
            </h2>
            <CustomSelect
              value={selectedPositionId}
              onChange={val => setSelectedPositionId(val)}
              options={[
                { label: '-- Choose Position --', value: '' },
                ...positions.map(pos => ({ label: `${pos.category} - ${pos.title}`, value: pos.id }))
              ]}
              className="w-full min-w-[250px]"
            />
          </div>
          
          {selectedPositionId && (
            <button 
              onClick={() => setIsCreating(!isCreating)}
              className="text-xs text-red-400 hover:underline"
            >
              {isCreating ? 'Cancel' : '+ Add Guide'}
            </button>
          )}
        </div>

        {isCreating && selectedPositionId && (
          <form onSubmit={handleCreate} className="mb-8 rounded-2xl bg-black/40 p-6 border border-red-500/30 space-y-4">
            <div>
              <label className="block text-xs text-white/60 mb-2">Title</label>
              <input required type="text" value={newGuide.title} onChange={e => setNewGuide({...newGuide, title: e.target.value})} className="w-full rounded-lg bg-black/60 border border-white/10 px-4 py-2 text-white outline-none focus:border-red-500" placeholder="e.g. Daily Operations Checklist" />
            </div>
            <div>
              <label className="block text-xs text-white/60 mb-2">Content (Description or SOP steps)</label>
              <textarea required rows={5} value={newGuide.content} onChange={e => setNewGuide({...newGuide, content: e.target.value})} className="w-full rounded-lg bg-black/60 border border-white/10 px-4 py-2 text-white outline-none focus:border-red-500" placeholder="Write the guide content here..." />
            </div>
            <div>
              <label className="block text-xs text-white/60 mb-2">Order Index (Sort Priority)</label>
              <input required type="number" value={newGuide.order_idx} onChange={e => setNewGuide({...newGuide, order_idx: parseInt(e.target.value) || 0})} className="w-full md:w-1/4 rounded-lg bg-black/60 border border-white/10 px-4 py-2 text-white outline-none focus:border-red-500" />
            </div>
            <button type="submit" className="mt-4 rounded-lg bg-red-500 px-6 py-2 text-sm font-semibold text-white hover:bg-red-400">Save Guide</button>
          </form>
        )}

        {!selectedPositionId ? (
          <div className="text-center py-12 text-white/40">Please select a position above.</div>
        ) : guides.length === 0 ? (
          <div className="text-center py-12 text-white/40">No guides found for this position.</div>
        ) : (
          <div className="space-y-4">
            {guides.map(guide => (
              <div key={guide.id} className="p-6 rounded-2xl bg-black/20 border border-white/5 flex flex-col gap-4 relative group">
                <div className="flex justify-between items-start">
                  <h4 className="font-semibold text-white text-lg">{guide.title}</h4>
                  <button onClick={() => handleDelete(guide.id)} className="text-xs text-red-400 opacity-0 group-hover:opacity-100 transition-opacity hover:underline">Delete</button>
                </div>
                <div className="text-sm text-white/70 whitespace-pre-wrap">{guide.content}</div>
                <div className="text-[10px] text-white/30 uppercase tracking-widest mt-2">Order: {guide.order_idx}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
