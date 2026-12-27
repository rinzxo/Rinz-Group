import { Capacitor } from '@capacitor/core'
import { supabase } from './supabase'

export async function sendPushNotification(
  userIds: string[] | 'all',
  title: string,
  body: string,
  url: string = '/'
) {
  try {
    let query = supabase
      .from('employee_profiles')
      .select('push_subscription, fcm_token')

    if (Array.isArray(userIds) && userIds.length > 0) {
      query = query.in('id', userIds)
    } else if (userIds === 'all') {
      query = query.neq('app_role', 'client')
    }

    const { data, error } = await query

    if (error) {
      console.error('Error fetching push tokens:', error)
      return
    }

    if (!data || data.length === 0) return

    const subscriptions = data
      .map((d) => d.push_subscription)
      .filter(Boolean)
    const fcmTokens = data
      .map((d) => d.fcm_token)
      .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)

    if (subscriptions.length === 0 && fcmTokens.length === 0) return

    const isLocalHost =
      typeof window !== 'undefined' &&
      !Capacitor.isNativePlatform() &&
      (window.location.hostname === 'localhost' || window.location.hostname.endsWith('.localhost'))
    const defaultApi = isLocalHost ? 'http://localhost:4000/api' : 'https://api.rinzgroup.biz.id/api'
    const apiUrl = (import.meta.env.VITE_API_BASE_URL || defaultApi).replace(/\/$/, '')
    const endpoint = apiUrl.endsWith('/api') ? `${apiUrl}/notify` : `${apiUrl}/api/notify`

    await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title,
        body,
        url,
        subscriptions,
        fcmTokens,
      }),
    })
  } catch (err) {
    console.error('Failed to trigger push notification:', err)
  }
}
