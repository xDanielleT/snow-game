import { defineConfig } from 'vite';

// Relative base so the production build runs cleanly inside itch.io's HTML5 iframe
export default defineConfig({
  base: './',
});
