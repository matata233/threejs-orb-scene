import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths so the build works under any GitHub Pages sub-path
  // (e.g. https://<user>.github.io/<repo>/)
  base: './',
});
