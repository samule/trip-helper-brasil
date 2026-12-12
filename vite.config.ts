import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/  (vitest/config's defineConfig = Vite's, plus the `test` block)
export default defineConfig({
  plugins: [react()],
  // Relative asset paths: the same build works at a domain root (Vercel, Netlify) and in a
  // subfolder like GitHub Pages' samule.github.io/trip-helper-brasil/. Fine because there is no router.
  base: './',
  test: {
    environment: 'jsdom', // a fake browser (DOM, localStorage) inside Node
  },
})
