import { defineConfig } from 'vitest/config'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  server: { proxy: { '/api': 'http://127.0.0.1:8787' } }, // `npm run dev:api` (wrangler dev) sert l'API en local
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'Holo Voyage',
        short_name: 'Holo Voyage',
        description: "Apprendre l'anglais par situations de voyage",
        lang: 'fr',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#020509',
        theme_color: '#020509',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api\//],
        globPatterns: ['**/*.{js,css,html,woff2,woff,png,svg,json}'],
        runtimeCaching: [
          {
            urlPattern: /\/audio\/.*\.mp3$/,
            handler: 'CacheFirst',
            // v2 : certaines phrases ont changé de texte sous le même nom de fichier. Seul un vrai MP3 est mis en cache
            // (un fichier absent renvoie la page de l'appli avec un 200).
            options: { cacheName: 'audio-v2', expiration: { maxEntries: 1000 }, cacheableResponse: { headers: { 'content-type': 'audio/mpeg' } }, rangeRequests: true },
          },
        ],
      },
    }),
  ],

})
