import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative paths allow the app to work on a GitHub Pages project URL.
export default defineConfig({
  plugins: [react()],
  base: './',
})
