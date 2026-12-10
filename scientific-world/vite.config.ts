import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// `npm run dev` serves the React app with hot reload and proxies API/redirect
// calls to `npm run dev:api` (wrangler dev on port 8787).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8787',
      '/go': 'http://127.0.0.1:8787',
      '/sitemap.xml': 'http://127.0.0.1:8787',
      '/robots.txt': 'http://127.0.0.1:8787',
    },
  },
  build: { sourcemap: false, chunkSizeWarningLimit: 600 },
});
