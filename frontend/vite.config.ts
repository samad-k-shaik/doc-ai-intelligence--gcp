import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Where `make dev` runs the FastAPI backend.
const api = 'http://localhost:8080'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // In production the API and the UI share one address. These make the dev server behave the
    // same way: /api calls and local PDF links (offline mode) go to the backend.
    proxy: {
      '/api': api,
      '/fake-gcs': api,
    },
  },
})
