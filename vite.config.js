import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import viteCompression from 'vite-plugin-compression';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  envPrefix: ['VITE_APPS_SCRIPT_URL', 'VITE_GOOGLE_CLIENT_ID'],
  plugins: [
    react(),
    // GitHub Pages cannot set custom security headers. A production-only meta
    // policy still blocks inline/unknown scripts and embedded plug-ins.
    {
      name: 'production-csp',
      apply: 'build',
      transformIndexHtml() {
        return [{ tag: 'meta', attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: "script-src 'self' https://accounts.google.com; object-src 'none'; base-uri 'self'; form-action 'self' https://accounts.google.com; upgrade-insecure-requests",
        }, injectTo: 'head-prepend' }];
      },
    },
    {
      name: 'static-campus-entry',
      apply: 'build',
      enforce: 'post',
      generateBundle(_, bundle) {
        // GitHub Pages serves directories without an SPA fallback.
        const html = bundle['index.html'].source;
        this.emitFile({
          type: 'asset',
          fileName: 'peta-3d/index.html',
          source: html.replaceAll('"./assets/', '"../assets/')
            .replace('content="index, follow"', 'content="noindex, nofollow"'),
        });
      },
    },
    viteCompression({
      algorithm: 'gzip',
      ext: '.gz',
      threshold: 1024,
    }),
    viteCompression({
      algorithm: 'brotliCompress',
      ext: '.br',
      threshold: 1024,
    }),
  ],
  base: './',
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  esbuild: {
    drop: process.env.NODE_ENV === 'production' ? ['console', 'debugger'] : [],
  },
  build: {
    target: 'esnext',
    minify: 'esbuild',
    cssMinify: true,
    rollupOptions: {
      input: {
        main: './index.html',
        designSystem: './design-system.html',
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'vendor-three';
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
        },
      },
    },
    chunkSizeWarningLimit: 700,
  },
  optimizeDeps: {
    include: [
      'three',
      'three/addons/utils/BufferGeometryUtils.js',
      'three/examples/jsm/environments/RoomEnvironment.js',
      'react',
      'react-dom',
      'lucide-react',
      'html5-qrcode',
      '@ui-sdk/react/button',
      '@ui-sdk/react/toolbar',
      '@ui-sdk/react/field',
      '@ui-sdk/react/input',
      '@ui-sdk/react/toast',
      '@ui-sdk/react/segmented-control',
    ],
  },
  server: {
    // Do not expose the development server to the network by default.
    host: process.env.LBB_DEV_LAN === '1' ? '0.0.0.0' : '127.0.0.1',
    port: 5173,
    watch: {
      usePolling: true,
      interval: 800,
    },
  },
});

