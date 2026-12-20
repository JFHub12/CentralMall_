import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: null,
        devOptions: {
          enabled: true,
        },
        includeAssets: [
          'favicon.ico',
          'favicon.svg',
          'favicon-16x16.png',
          'favicon-32x32.png',
          'favicon-96x96.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'sw-badge.js',
        ],
        manifest: {
          id: '/',
          name: 'Central Mall - Central University Hub',
          short_name: 'Central Mall',
          description:
            'Central University Miotso campus marketplace, Road GPS navigation, and CentralAI intelligent assistant.',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait-primary',
          background_color: '#24050B',
          theme_color: '#24050B',
          categories: ['shopping', 'education', 'navigation'],
          icons: [
            {
              src: '/pwa-192x192.png?v=2.1',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png?v=2.1',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png?v=2.1',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/apple-touch-icon.png?v=2.1',
              sizes: '180x180',
              type: 'image/png',
              purpose: 'any',
            },
          ],
          shortcuts: [
            {
              name: 'Student Market',
              url: '/#shop',
              description: 'Browse and buy textbooks, electronics, and food',
              icons: [{ src: '/pwa-192x192.png?v=2.1', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Campus GPS',
              url: '/#gps',
              description: 'Navigate Miotso campus roads and buildings',
              icons: [{ src: '/pwa-192x192.png?v=2.1', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'CentralAI Workspace',
              url: '/#ai',
              description: 'Ask CentralAI about Central University & Marketplace',
              icons: [{ src: '/pwa-192x192.png?v=2.1', sizes: '192x192', type: 'image/png' }],
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          importScripts: ['/sw-badge.js'],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          navigateFallbackDenylist: [/^\/api\//, /^\/favicon-suite\.html/, /^\/places-explorer\.html/],
          runtimeCaching: [
            {
              urlPattern: /^\/api\/(products|notices|weather|rates|gps\/search)/,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'central-mall-api-cache-v2',
                networkTimeoutSeconds: 8,
                expiration: {
                  maxEntries: 50,
                  maxAgeSeconds: 60 * 60 * 12,
                },
              },
            },
            {
              urlPattern: /^\/api\//,
              handler: 'NetworkOnly',
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
