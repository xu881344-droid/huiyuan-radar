import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

function readLegalConfig(): Record<string, unknown> {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'legal.config.json'), 'utf8').replace(/^\uFEFF/, '')) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export default defineConfig(({ mode }) => {
  const isAppStore = mode === 'appstore';
  const legal = readLegalConfig();
  const legalValues = {
    VITE_ICP_NUMBER: typeof legal.icp === 'string' ? legal.icp : '',
    VITE_PRIVACY_URL: typeof legal.privacyUrl === 'string' ? legal.privacyUrl : '',
    VITE_SUPPORT_URL: typeof legal.supportUrl === 'string' ? legal.supportUrl : '',
  };

  const plugins: PluginOption[] = [react()];
  if (!isAppStore) {
    plugins.push(
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeAssets: ['favicon.svg', 'favicon-32.png', 'icons/apple-touch-icon.png'],
        manifest: {
          name: '会员雷达 · 国产应用会员价格与关注清单',
          short_name: '会员雷达',
          description:
            '收录国产 AI、视频、音乐、阅读、工具与生活会员的订阅方案，支持关注清单、到价提醒、同类比价与组合算账。',
          lang: 'zh-CN',
          id: './',
          start_url: './',
          scope: './',
          display: 'standalone',
          display_override: ['standalone', 'minimal-ui'],
          orientation: 'portrait',
          theme_color: '#F4F4F0',
          background_color: '#F4F4F0',
          categories: ['shopping', 'finance', 'utilities'],
          prefer_related_applications: false,
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
          shortcuts: [
            { name: '关注清单', short_name: '关注', url: './#/watchlist', icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
            { name: '同类比价', short_name: '比价', url: './#/compare', icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,webp}'],
          globIgnores: ['screenshots/**', 'download/**'],
          navigateFallback: 'index.html',
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.pathname.endsWith('/data/catalog.json'),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'huiyuan-catalog-v1',
                networkTimeoutSeconds: 4,
                expiration: { maxEntries: 2, maxAgeSeconds: 60 * 60 * 24 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /\/icons\/apps\/[^/]+\.webp$/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'huiyuan-app-icons-v1',
                expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: { enabled: false },
      }),
    );
  }

  return {
    base: './',
    plugins,
    // 把 legal.config.json 中的备案/隐私/支持信息注入前端（空值时不显示）
    define: Object.fromEntries(
      Object.entries(legalValues).map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)]),
    ),
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
    },
    preview: {
      host: '127.0.0.1',
      port: 4173,
      strictPort: true,
    },
    build: {
      target: 'es2022',
      cssCodeSplit: true,
      sourcemap: false,
      outDir: isAppStore ? 'dist-appstore' : 'dist',
      emptyOutDir: true,
    },
  };
});
