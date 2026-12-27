import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  server: { port: 8787, strictPort: true },
  plugins: [cloudflare(mode === 'test' ? { persistState: { path: process.env.TEST_STATE ?? '.cloudflare/test-state' } } : {})],
}));
