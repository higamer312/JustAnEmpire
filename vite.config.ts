import { resolve } from 'node:path'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// JustAnEmpire is a Manifest V3 Chrome extension with two pages:
// index.html (side panel + dev preview) and newtab.html (new-tab check-in).
// Everything in public/ is copied to dist/ unchanged, including manifest.json
// and background.js, so dist/ can be loaded directly as an unpacked extension.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: '127.0.0.1', port: 5173, strictPort: false },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        newtab: resolve(import.meta.dirname, 'newtab.html'),
      },
    },
  },
})
