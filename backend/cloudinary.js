import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'

dotenv.config({
  path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '.env')
})

function readEnv(key) {
  return process.env[key]?.trim() ?? ''
}

export const cloudinaryConfig = {
  cloudName: readEnv('CLOUDINARY_CLOUD_NAME'),
  apiKey: readEnv('CLOUDINARY_API_KEY'),
  apiSecret: readEnv('CLOUDINARY_API_SECRET'),
  uploadFolder: readEnv('CLOUDINARY_UPLOAD_FOLDER') || 'rinzgroup',
  uploadPreset: readEnv('CLOUDINARY_UPLOAD_PRESET')
}

export const hasCloudinaryConfig = Boolean(
  cloudinaryConfig.cloudName && cloudinaryConfig.apiKey && cloudinaryConfig.apiSecret
)

export function getCloudinaryPublicConfig() {
  return {
    cloudName: cloudinaryConfig.cloudName,
    uploadFolder: cloudinaryConfig.uploadFolder,
    uploadPreset: cloudinaryConfig.uploadPreset
  }
}

export function createCloudinarySignature(params) {
  if (!hasCloudinaryConfig) {
    throw new Error('Cloudinary is not configured.')
  }

  const filteredEntries = Object.entries(params)
    .map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .filter(([key]) => key !== 'file' && key !== 'api_key' && key !== 'signature')
    .sort(([left], [right]) => left.localeCompare(right))

  const signatureBase = filteredEntries.map(([key, value]) => `${key}=${value}`).join('&')

  return crypto
    .createHash('sha1')
    .update(`${signatureBase}${cloudinaryConfig.apiSecret}`)
    .digest('hex')
}
