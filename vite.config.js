import { localChat } from './localChat.mjs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'financeguru-local-chat',
    configureServer(server) {
      server.middlewares.use('/api/local-chat', localChat);
    },
  }],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8787',
    },
  },
});
