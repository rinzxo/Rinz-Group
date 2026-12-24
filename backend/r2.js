import crypto from 'node:crypto'
import path from 'node:path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3'

dotenv.config({
  path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '.env')
})

function readEnv(key) {
  return process.env[key]?.trim() ?? ''
}

export const r2Config = {
  endpoint: readEnv('R2_ENDPOINT'),
  accessKeyId: readEnv('R2_ACCESS_KEY_ID'),
  secretAccessKey: readEnv('R2_SECRET_ACCESS_KEY'),
  bucket: readEnv('R2_BUCKET') || 'rinzgroup',
  publicUrl: readEnv('R2_PUBLIC_URL').replace(/\/$/, '')
}

export const missingR2Env = [
  !r2Config.endpoint ? 'R2_ENDPOINT' : null,
  !r2Config.accessKeyId ? 'R2_ACCESS_KEY_ID' : null,
  !r2Config.secretAccessKey ? 'R2_SECRET_ACCESS_KEY' : null,
  !r2Config.bucket ? 'R2_BUCKET' : null
].filter(Boolean)

export const hasR2Config = missingR2Env.length === 0

export const r2Client = hasR2Config
  ? new S3Client({
      region: 'auto',
      endpoint: r2Config.endpoint,
      forcePathStyle: true,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      credentials: {
        accessKeyId: r2Config.accessKeyId,
        secretAccessKey: r2Config.secretAccessKey
      }
    })
  : null

function sanitizeSegment(str, fallback = 'uploads') {
  const cleaned = String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9/_-]+/g, '-')
    .replace(/\.{2,}/g, '')
    .replace(/^\/+|\/+$/g, '')
  return cleaned || fallback
}

function sanitizeFilename(name) {
  const ext = path.extname(name || '').toLowerCase().replace(/[^.a-z0-9]/g, '')
  const base = path
    .basename(name || 'file', path.extname(name || ''))
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'file'
  return `${base}${ext}`
}

export async function uploadBufferToR2({ buffer, contentType, originalName, folder = 'uploads' }) {
  if (!r2Client) {
    throw new Error(`Cloudflare R2 is not configured. Missing: ${missingR2Env.join(', ')}`)
  }

  const safeFolder = sanitizeSegment(folder, 'uploads')
  const safeName = sanitizeFilename(originalName)
  const uniqueId = crypto.randomBytes(6).toString('hex')
  const key = `${safeFolder}/${Date.now()}-${uniqueId}-${safeName}`

  await r2Client.send(
    new PutObjectCommand({
      Bucket: r2Config.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType || 'application/octet-stream',
      CacheControl: 'public, max-age=31536000, immutable'
    })
  )

  return { key }
}

export async function getObjectFromR2(key) {
  if (!r2Client) {
    throw new Error('Cloudflare R2 is not configured.')
  }
  const cleanKey = String(key || '').replace(/^\/+/, '')
  if (!cleanKey || cleanKey.includes('..')) {
    throw new Error('Invalid object key.')
  }
  return r2Client.send(
    new GetObjectCommand({
      Bucket: r2Config.bucket,
      Key: cleanKey
    })
  )
}

export async function putExactKeyToR2({ key, buffer, contentType }) {
  if (!r2Client) {
    throw new Error('Cloudflare R2 is not configured.')
  }
  const cleanKey = String(key || '').replace(/^\/+/, '')
  if (!cleanKey || cleanKey.includes('..')) {
    throw new Error('Invalid object key.')
  }
  await r2Client.send(
    new PutObjectCommand({
      Bucket: r2Config.bucket,
      Key: cleanKey,
      Body: buffer,
      ContentType: contentType || 'application/octet-stream',
      CacheControl: 'no-cache'
    })
  )
  return { key: cleanKey }
}

export async function headObjectInR2(key) {
  if (!r2Client) return null
  try {
    return await r2Client.send(
      new HeadObjectCommand({
        Bucket: r2Config.bucket,
        Key: String(key || '').replace(/^\/+/, '')
      })
    )
  } catch {
    return null
  }
}
