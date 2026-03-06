import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3960,
    host: true,
    proxy: {
      '/pos': { target: 'http://localhost:3000', rewrite: p => p.replace(/^\/pos/, '') },
      '/sentry': { target: 'http://localhost:3890', rewrite: p => p.replace(/^\/sentry/, '') },
      '/barriers': { target: 'http://localhost:3100', rewrite: p => p.replace(/^\/barriers/, '') },
      '/display': { target: 'http://localhost:3950', rewrite: p => p.replace(/^\/display/, '') },
    }
  }
})
