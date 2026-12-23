import { defineConfig } from 'vite';
import { swPlugin } from './scripts/sw-plugin.mjs';

// Cổng 5173 cố định: API key Google Drive chỉ cho phép localhost:5173.
export default defineConfig({
  base: './',
  plugins: [swPlugin()],
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
});
