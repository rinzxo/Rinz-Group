import { supabase } from './supabase'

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

const KITAATUR_DOC_ID = 'kitaatur'

export async function getKitaAturDocs(): Promise<KitaAturDocsPayload | null> {
  const { data, error } = await supabase
    .from('app_docs')
    .select('payload')
    .eq('id', KITAATUR_DOC_ID)
    .maybeSingle()

  if (error) {
    if (error.message.includes('does not exist') || error.code === '42P01') {
      return null
    }
    throw new Error(error.message)
  }

  return data?.payload ? (data.payload as KitaAturDocsPayload) : null
}

export async function updateKitaAturDocs(payload: KitaAturDocsPayload): Promise<void> {
  const { data: sessionData } = await supabase.auth.getSession()
  const userId = sessionData?.session?.user?.id || null

  const { error } = await supabase.from('app_docs').upsert(
    {
      id: KITAATUR_DOC_ID,
      payload,
      updated_by: userId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  )

  if (error) {
    if (error.message.includes('does not exist') || error.code === '42P01') {
      throw new Error('Tabel app_docs belum dibuat di Supabase. Jalankan supabase_app_docs.sql terlebih dahulu.')
    }
    throw new Error(error.message)
  }
}
