/**
 * vite.config.js — Configuração do Vite com PWA
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'capybara.glb'],
      manifest: {
        name: 'Charlie a Capivara — Floresta Viva',
        short_name: 'Charlie Capivara',
        description: 'Floresta 3D ao vivo com memória persistente, agentes autônomos e desenhos procedurais',
        theme_color: '#2d5d2d',
        background_color: '#f5f0e1',
        display: 'standalone',
        orientation: 'landscape-primary',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
        categories: ['entertainment', 'simulation'],
        screenshots: [],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,glb,woff2}'],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024, // 10MB para bundles grandes
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/pt\.wikipedia\.org\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'wikipedia-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 7 * 24 * 60 * 60,
              },
              networkTimeoutSeconds: 10,
            },
          },
          {
            urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'webllm-cache',
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 30 * 24 * 60 * 60,
              },
            },
          },
        ],
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes('node_modules')) {
            if (id.includes('@mlc-ai/web-llm')) {
              return 'vendor-llm';
            }
            if (id.includes('three') || id.includes('@react-three')) {
              return 'vendor-three';
            }
            if (id.includes('d3')) {
              return 'vendor-d3';
            }
            if (id.includes('dexie')) {
              return 'vendor-db';
            }
            if (id.includes('react') || id.includes('react-dom')) {
              return 'vendor-react';
            }
            return 'vendor';
          }
        },
      },
    },
  },
  optimizeDeps: {
    include: ['three', '@react-three/fiber', '@react-three/drei', 'd3', 'dexie'],
  },
  server: {
    port: 5173,
    host: true,
  },
});