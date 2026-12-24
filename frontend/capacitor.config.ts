import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'id.biz.rinzgroup.member',
  appName: 'My Rinz Group',
  webDir: 'dist',
  server: {
    url: 'https://member.rinzgroup.biz.id',
    androidScheme: 'https',
    cleartext: false,
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: '#FFFFFF',
    },
  },
}

export default config
