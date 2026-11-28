import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/riposte/',
  // The logic checker's Z3 build runs threads, which need cross-origin
  // isolation. In production coi-serviceworker supplies these headers.
  // The website serves the shared fonts at /fonts/; borrow them while developing.
  // shared/model-client.ts lives outside this app
  server: { fs: { allow: ['..'] }, proxy: { '/fonts': { target: 'https://synestheizure.net', changeOrigin: true } }, headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' } },
  preview: { headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' } },
})
