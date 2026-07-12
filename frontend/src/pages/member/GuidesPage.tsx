import { useMember } from '../../context/MemberContext'

export function GuidesPage() {
  const { guides, profile } = useMember()

  return (
    <div className="flex flex-col h-full space-y-8 max-w-4xl mx-auto">
      <div>
        <h1 className="font-(--font-display) text-3xl text-white">Panduan Jabatan</h1>
        <p className="text-sm text-white/50 mt-1">
          {(profile?.level ?? 0) >= 9 || profile?.position?.category === 'C-Suite' 
            ? 'Menampilkan semua SOP dan Panduan Jabatan di seluruh perusahaan.' 
            : (profile?.position ? `SOP and Job Guides for ${profile.position.title}` : 'Your position has not been assigned yet.')}
        </p>
      </div>

      {guides.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-[#050505] p-10">
          <p className="text-white/50">Tidak ada panduan untuk jabatan Anda saat ini.</p>
          <p className="text-xs mt-2 text-white/30">Hubungi Administrator jika Anda merasa ini adalah kesalahan.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {guides.map((guide, index) => (
            <div 
              key={guide.id}
              className="relative flex flex-col rounded-2xl border border-white/5 bg-white/5 p-8 transition-all duration-300 hover:bg-white/10"
            >
              <div className="absolute top-0 left-0 w-1 h-full bg-[#d0b06f] rounded-l-2xl opacity-50"></div>
              
              <div className="flex items-center gap-4 mb-4">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#d0b06f]/20 text-[#d0b06f] font-bold text-sm">
                  {index + 1}
                </div>
                <div>
                  <h3 className="font-semibold text-xl text-white tracking-wide">{guide.title}</h3>
                  {guide.job_positions && (
                    <span className="text-xs text-[#d0b06f] bg-[#d0b06f]/10 px-2 py-0.5 rounded uppercase tracking-wider">
                      {guide.job_positions.title}
                    </span>
                  )}
                </div>
              </div>
              
              <div className="pl-12 text-sm text-white/70 whitespace-pre-wrap leading-relaxed">
                {guide.content}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
