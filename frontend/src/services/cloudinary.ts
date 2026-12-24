import { Capacitor } from '@capacitor/core'

const IS_LOCAL_HOST =
  typeof window !== 'undefined' &&
  !Capacitor.isNativePlatform() &&
  (window.location.hostname === 'localhost' || window.location.hostname.endsWith('.localhost'))

function getMediaUploadEndpoint(): string {
  const defaultBase = IS_LOCAL_HOST
    ? 'http://localhost:4000/api'
    : 'https://api.rinzgroup.biz.id/api'
  const raw = (import.meta.env.VITE_API_BASE_URL || defaultBase).replace(/\/$/, '')
  const apiBase = raw.endsWith('/api') ? raw : `${raw}/api`
  return `${apiBase}/media/upload`
}

// Uploads media to Cloudflare R2 via Rinz Group API (kept export name for caller compatibility)
export async function uploadToCloudinary(file: File, folder = 'uploads'): Promise<string> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('folder', folder)

  const response = await fetch(getMediaUploadEndpoint(), {
    method: 'POST',
    body: formData,
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(errorData.error || errorData.message || 'Gagal mengunggah file ke Cloudflare R2')
  }

  const data = await response.json()
  return data.url || data.secure_url
}
