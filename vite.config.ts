import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  server: { port: 8787, strictPort: true },
  plugins: [react(), cloudflare(mode === 'test' ? { persistState: { path: process.env.TEST_STATE ?? '.cloudflare/test-state' } } : {})],
}));
