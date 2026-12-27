import { isVideoMedia } from '../services/ticketMedia'
import type { TicketAttachment } from '../types/psa'

export function TicketMediaItem({
  url,
  type,
  name,
}: {
  url: string
  type?: 'image' | 'video' | null
  name?: string
}) {
  const isVid = isVideoMedia(url, type)
  if (isVid) {
    return (
      <div className="overflow-hidden rounded-lg border border-[#0B0B0D]/12 bg-black">
        <video
          src={url}
          controls
          playsInline
          preload="metadata"
          className="max-h-64 w-full object-contain"
        />
        {name && (
          <p className="truncate bg-[#0B0B0D] px-2.5 py-1 text-[10px] font-medium text-white/80">
            {name}
          </p>
        )}
      </div>
    )
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="group block overflow-hidden rounded-lg border border-[#0B0B0D]/12 bg-white"
    >
      <img
        src={url}
        alt={name || 'Lampiran tiket'}
        loading="lazy"
        className="max-h-56 w-full object-cover transition-transform duration-150 group-hover:scale-[1.01]"
      />
    </a>
  )
}

export function TicketMediaGrid({ attachments }: { attachments?: TicketAttachment[] | null }) {
  if (!attachments || attachments.length === 0) return null
  return (
    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {attachments.map((att, idx) => (
        <TicketMediaItem key={`${att.url}-${idx}`} url={att.url} type={att.type} name={att.name} />
      ))}
    </div>
  )
}
