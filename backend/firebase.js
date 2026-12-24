import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { getMessaging } from 'firebase-admin/messaging'

dotenv.config({
  path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '.env')
})

const REQUIRED_FIREBASE_KEYS = [
  'FIREBASE_PROJECT_ID',
  'FIREBASE_CLIENT_EMAIL',
  'FIREBASE_PRIVATE_KEY'
]

function readEnv(key) {
  return process.env[key]?.trim() ?? ''
}

export const firebaseConfig = {
  projectId: readEnv('FIREBASE_PROJECT_ID'),
  clientEmail: readEnv('FIREBASE_CLIENT_EMAIL'),
  privateKey: readEnv('FIREBASE_PRIVATE_KEY').replace(/\\n/g, '\n')
}

export const missingFirebaseEnv = REQUIRED_FIREBASE_KEYS.filter((key) => !readEnv(key))
export const hasFirebaseConfig = missingFirebaseEnv.length === 0

const app = hasFirebaseConfig
  ? getApps().length
    ? getApps()[0]
    : initializeApp({
        credential: cert({
          projectId: firebaseConfig.projectId,
          clientEmail: firebaseConfig.clientEmail,
          privateKey: firebaseConfig.privateKey
        })
      })
  : null

export const db = app ? getFirestore(app) : null
export const messaging = app ? getMessaging(app) : null
