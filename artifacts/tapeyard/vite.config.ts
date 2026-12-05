import path from 'path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

import runtimeErrorOverlay from '@replit/vite-plugin-runtime-error-modal';

export default defineConfig(async ({ command }) => {
  // Replit supplies these values for its managed development workflow.
  // Static CI builds need a base path but do not open a listening port.
  const rawPort = process.env.PORT;
  if (command === 'serve' && !rawPort) {
    throw new Error('PORT environment variable is required for the preview server.');
  }
  const port = rawPort === undefined ? undefined : Number(rawPort);
  if (port !== undefined && (!Number.isInteger(port) || port <= 0 || port > 65535)) {
    throw new Error(`Invalid PORT value: "${rawPort}"`);
  }
  const rawBase = process.env.BASE_PATH ?? (command === 'build' ? '/' : undefined);
  if (!rawBase || !rawBase.startsWith('/') || rawBase.startsWith('//') || /[?#\\]/.test(rawBase)) {
    throw new Error('BASE_PATH must be an absolute URL path, such as /tapeyard/.');
  }
  const basePath = `${rawBase.replace(/\/+$/, '')}/`;

  return {
  base: basePath,
  // Bake the version's build date into the static app, not the visitor's date.
  define: {
    __TAPEYARD_UPDATED_AT__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    tailwindcss(),
    ...(command === 'serve' ? [runtimeErrorOverlay()] : []),
    // Offline-after-first-load: precache the app shell, fonts and worklets.
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icon.svg', 'robots.txt'],
      manifest: {
        name: 'Tapeyard',
        short_name: 'Tapeyard',
        description: 'Make new sound found. Age your recordings into a thrift-store cassette, entirely in your browser.',
        theme_color: '#1a120d',
        background_color: '#150f0b',
        display: 'standalone',
        start_url: basePath,
        scope: basePath,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2,wasm,json,mp3}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
    ...(process.env.NODE_ENV !== 'production' &&
    process.env.REPL_ID !== undefined
      ? [
          await import('@replit/vite-plugin-cartographer').then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, '..'),
            }),
          ),
          await import('@replit/vite-plugin-dev-banner').then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@assets': path.resolve(
        import.meta.dirname,
        '..',
        '..',
        'attached_assets',
      ),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
  },
  server: {
    port,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
  },
  };
});
