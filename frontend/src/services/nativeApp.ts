import { Capacitor } from '@capacitor/core'
import { App as CapApp } from '@capacitor/app'
import { StatusBar, Style } from '@capacitor/status-bar'
import { PushNotifications } from '@capacitor/push-notifications'
import { supabase } from './supabase'

let shellInitialized = false
let pushListenersBound = false

export function initNativeShell() {
  if (shellInitialized || !Capacitor.isNativePlatform()) return
  shellInitialized = true

  // Monochrome white status bar with dark icons
  void StatusBar.setStyle({ style: Style.Light }).catch(() => {})
  void StatusBar.setBackgroundColor({ color: '#FFFFFF' }).catch(() => {})

  // Android hardware back button navigates history before exiting
  void CapApp.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack && window.location.pathname !== '/' && window.location.pathname !== '/login') {
      window.history.back()
    } else {
      void CapApp.exitApp()
    }
  })
}

export async function setupNativePushNotifications(userId: string) {
  if (!Capacitor.isNativePlatform()) return

  try {
    // High-priority channel for Android 8+
    await PushNotifications.createChannel({
      id: 'rinz_default',
      name: 'Rinz Group Notifikasi',
      description: 'Notifikasi misi, chat divisi, tiket, dan slip gaji Rinz Group',
      importance: 5,
      visibility: 1,
      sound: 'default',
      vibration: true,
    }).catch(() => {})

    let perm = await PushNotifications.checkPermissions()
    if (perm.receive === 'prompt') {
      perm = await PushNotifications.requestPermissions()
    }
    if (perm.receive !== 'granted') return

    if (!pushListenersBound) {
      pushListenersBound = true

      await PushNotifications.addListener('registration', async (token) => {
        if (!token?.value) return
        await supabase
          .from('employee_profiles')
          .update({ fcm_token: token.value })
          .eq('id', userId)
      })

      await PushNotifications.addListener('registrationError', (err) => {
        console.error('Native FCM registration error:', err)
      })

      await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
        const targetUrl = action.notification?.data?.url
        if (typeof targetUrl === 'string' && targetUrl.startsWith('/')) {
          window.location.href = targetUrl
        }
      })
    }

    await PushNotifications.register()
  } catch (err) {
    console.error('Failed to setup native push notifications:', err)
  }
}
