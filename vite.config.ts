import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  build: { target: ['chrome100', 'edge100', 'firefox100', 'safari15.4'], chunkSizeWarningLimit: 1200 },
})
