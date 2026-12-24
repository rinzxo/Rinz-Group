import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  build: {
    target: 'es2020',
  },
  plugins: [
    react(), 
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      registerType: 'autoUpdate',
      devOptions: {
        enabled: true
      },
      manifest: {
        name: 'Rinz Group Employee Panel',
        short_name: 'Rinz Panel',
        description: 'Employee Dashboard and Gamification for Rinz Group',
        theme_color: '#d0b06f',
        background_color: '#0a0a0a',
        display: 'standalone',
        icons: [
          {
            src: '/assets/logo/RG-ICON-WHITE.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/assets/logo/RG-ICON-WHITE.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ],
})
