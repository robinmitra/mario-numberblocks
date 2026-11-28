import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the build works on GitHub Pages, a sub-folder, or inside a native wrapper later.
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
  },
});
