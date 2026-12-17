import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// /api istekleri geliştirme sırasında Python API'sine (8000) yönlendirilir.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:8000' } },
})
