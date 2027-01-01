import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

function resolveGithubPagesBase(): string {
  if (process.env.GITHUB_PAGES_BASE) {
    return process.env.GITHUB_PAGES_BASE;
  }
  if (process.env.GITHUB_REPOSITORY) {
    const repoName = process.env.GITHUB_REPOSITORY.split('/')[1] || '';
    if (repoName.endsWith('.github.io')) {
      return '/';
    }
    if (repoName) {
      return `/${repoName}/`;
    }
  }
  return './';
}

const resolvedBase = resolveGithubPagesBase();

export default defineConfig({
  base: resolvedBase,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: [
        'icons/favicon.png',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'images/command-banner.jpg',
        'images/armory-banner.jpg',
      ],
      manifest: {
        id: resolvedBase,
        start_url: resolvedBase,
        scope: resolvedBase,
        name: 'Echocalypse Hub — Scarlet Covenant Global',
        short_name: 'EchoHub',
        description:
          'Trạm Chỉ Huy Awakener: Kiểm toán CP & Video tài khoản, Đội hình, ROI Gói nạp & Bản tin Global cho Echocalypse: The Scarlet Covenant',
        lang: 'vi',
        theme_color: '#090a0e',
        background_color: '#090a0e',
        display: 'standalone',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,jpg,webp,svg,ico}'],
        navigateFallbackDenylist: [/\/data\/.*\.json$/i],
        runtimeCaching: [
          {
            urlPattern: /\/data\/.*\.json$/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'echohub-json-data',
              networkTimeoutSeconds: 4,
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
    }),
  ],
});
