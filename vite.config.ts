import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const rawBase = process.env.VITE_BASE || './';
const normalizedBase =
  rawBase === './'
    ? './'
    : `/${rawBase.replace(/^\/+|\/+$/g, '')}/`;

export default defineConfig({
  base: normalizedBase,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: [
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/apple-touch-icon.png',
        'icons/favicon.svg',
      ],
      manifest: {
        name: '口播大师 · Creator Studio',
        short_name: '口播大师',
        description: '从选题灵感、脚本创作、分镜设计到专业提词与拍摄的一站式短视频口播工作台 PWA',
        theme_color: '#0B1324',
        background_color: '#0B1324',
        display: 'standalone',
        orientation: 'any',
        scope: './',
        start_url: './',
        lang: 'zh-CN',
        categories: ['productivity', 'video', 'utilities'],
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === 'document',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'pages-cache',
            },
          },
        ],
      },
    }),
  ],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'lucide-react', 'idb'],
          'data-library': [
            './src/data/industries.ts',
            './src/data/hooks.ts',
            './src/data/painPoints.ts',
            './src/data/closings.ts',
            './src/data/templates.ts',
            './src/data/cases.ts',
            './src/data/shootingKnowledge.ts',
          ],
        },
      },
    },
  },
});
