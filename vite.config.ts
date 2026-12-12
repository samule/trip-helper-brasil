import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/  (vitest/config's defineConfig = Vite's, plus the `test` block)
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom', // a fake browser (DOM, localStorage) inside Node
  },
})
