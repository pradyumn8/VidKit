import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { PAGES } from './config/site.mjs';

const input = { index: resolve('site/index.html') };
for (const p of PAGES) input[p.slug] = resolve(`site/${p.slug}/index.html`);

// Cross-origin isolation enables SharedArrayBuffer, which the much faster
// multi-threaded ffmpeg core needs. Mirror these headers on your host.
const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  server: { headers },
  preview: { headers },
  root: 'site',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: { input },
  },
  // ffmpeg.wasm spawns its own worker; pre-bundling breaks it in dev.
  optimizeDeps: { exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'] },
});
