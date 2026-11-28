import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    rollupOptions: {
      input: {
        titlebar: path.resolve(__dirname, 'titlebar.html'),
        main: path.resolve(__dirname, 'index.html'),
        sidebar: path.resolve(__dirname, 'sidebar.html'),
      },
    },
  },
});
