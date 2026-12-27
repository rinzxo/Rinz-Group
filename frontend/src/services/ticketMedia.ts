import { uploadToCloudinary } from './cloudinary'
import type { TicketAttachment } from '../types/psa'

export const TICKET_IMAGE_MAX_BYTES = 5 * 1024 * 1024 // 5 MB
export const TICKET_VIDEO_MAX_BYTES = 15 * 1024 * 1024 // 15 MB
export const TICKET_MAX_ATTACHMENTS = 3

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime'])

export const TICKET_MEDIA_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime'

export function validateTicketMediaFile(file: File): { ok: true; mediaType: 'image' | 'video' } | { ok: false; error: string } {
  const mime = (file.type || '').toLowerCase()
  if (ALLOWED_IMAGE_MIMES.has(mime)) {
    if (file.size > TICKET_IMAGE_MAX_BYTES) {
      return { ok: false, error: `Ukuran gambar "${file.name}" melebihi batas 5 MB.` }
    }
    return { ok: true, mediaType: 'image' }
  }
  if (ALLOWED_VIDEO_MIMES.has(mime)) {
    if (file.size > TICKET_VIDEO_MAX_BYTES) {
      return { ok: false, error: `Ukuran video "${file.name}" melebihi batas 15 MB.` }
    }
    return { ok: true, mediaType: 'video' }
  }
  return {
    ok: false,
    error: `Format "${file.name}" tidak didukung. Gunakan gambar (JPG/PNG/WebP/GIF, maks 5 MB) atau video (MP4/WebM/MOV, maks 15 MB).`,
  }
}

export async function uploadTicketMedia(file: File): Promise<TicketAttachment> {
  const check = validateTicketMediaFile(file)
  if (!check.ok) throw new Error(check.error)
  const url = await uploadToCloudinary(file, 'ticket-media')
  return {
    url,
    type: check.mediaType,
    name: file.name,
    size: file.size,
  }
}

export function isVideoMedia(url?: string | null, type?: string | null): boolean {
  if (type === 'video') return true
  if (!url) return false
  return /\.(mp4|webm|mov)(\?|$)/i.test(url)
}
