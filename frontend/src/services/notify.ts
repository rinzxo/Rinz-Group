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
      .select('push_subscription')
      .not('push_subscription', 'is', null)

    if (Array.isArray(userIds) && userIds.length > 0) {
      query = query.in('id', userIds)
    }

    const { data, error } = await query

    if (error) {
      console.error('Error fetching push subscriptions:', error)
      return
    }

    if (!data || data.length === 0) return

    const subscriptions = data.map(d => d.push_subscription)

    const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api'
    
    await fetch(`${apiUrl}/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        title,
        body,
        url,
        subscriptions
      })
    })
  } catch (err) {
    console.error('Failed to trigger push notification:', err)
  }
}
