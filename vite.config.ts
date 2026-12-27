import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 8787, strictPort: true },
  plugins: [react(), cloudflare(process.env.TEST_STATE ? { persistState: { path: process.env.TEST_STATE }, inspectorPort: false } : {})],
});
