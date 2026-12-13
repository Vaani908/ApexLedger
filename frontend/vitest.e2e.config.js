import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// End-to-end test: real React app + the browser data layer (localStorage).
// No server is needed. Run: npm run test:e2e
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/shared/test-setup.js',
    include: ['e2e/**/*.e2e.jsx'],
    testTimeout: 30000,
    css: false,
  },
});
