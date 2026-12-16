import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Hashed bundles go to /_app, apart from the unhashed files in public/assets,
  // so deploy/deploy.ps1 can cache /_app for a year and everything else briefly.
  build: { assetsDir: '_app' },
})
