import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Fonts stay in files of their own: the page's security policy does not allow embedded ones.
  build: { assetsInlineLimit: 0, assetsDir: 'static' },
  server: { port: 8787, strictPort: true },
  environments: { client: { build: { rolldownOptions: { input: ['index.html', 'privacy.html', 'terms.html'] } } } },
  plugins: [react(), cloudflare(process.env.TEST_STATE ? { persistState: { path: process.env.TEST_STATE }, inspectorPort: false } : {})],
});
