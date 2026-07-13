import { doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'

export type KitaAturDocsPayload = {
  title: string
  description: string
  logo: string
  videoUrl: string
  sections: Array<{
    id: string
    title: string
    icon: string
    content: string
    subsections?: Array<{
      title: string
      content: string
    }>
  }>
}

const DOCS_COLLECTION = 'app_docs'
const KITAATUR_DOC_ID = 'kitaatur'

export async function getKitaAturDocs(): Promise<KitaAturDocsPayload | null> {
  if (!db) return null
  const snapshot = await getDoc(doc(db, DOCS_COLLECTION, KITAATUR_DOC_ID))
  return snapshot.exists() ? (snapshot.data() as KitaAturDocsPayload) : null
}

export async function updateKitaAturDocs(payload: KitaAturDocsPayload): Promise<void> {
  if (!db) throw new Error('Firestore is not configured.')
  await setDoc(doc(db, DOCS_COLLECTION, KITAATUR_DOC_ID), payload)
}
