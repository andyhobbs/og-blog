import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';

// Фронтенд живе в web/, збирається в dist/, який віддає Express (server/server.js)
export default defineConfig({
  root: 'web',
  plugins: [tailwindcss(), svelte()],
  build: { outDir: '../dist', emptyOutDir: true },
});
