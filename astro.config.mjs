// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import node from '@astrojs/node';

// https://astro.build/config
export default defineConfig({
  integrations: [react()],
  output: 'server',
  adapter: node({
    mode: 'standalone'
  }),
  server: {
    port: 4321,
    host: true
  },
  vite: {
    ssr: {
      external: ['algosdk', 'pg', 'bcrypt', 'ws']
    },
    optimizeDeps: {
      exclude: ['algosdk', 'pg']
    }
  }
});
