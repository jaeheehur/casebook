import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  base: './',
  plugins: [svelte()],
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
});
