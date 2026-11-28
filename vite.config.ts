import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// https://vite.dev/config/
export default defineConfig({
  plugins: [tailwindcss(), react()],
  optimizeDeps: {
    include: ['@js-preview/excel']
  },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        excelPreview: fileURLToPath(
          new URL('./excel-preview.html', import.meta.url)
        )
      }
    }
  },
  resolve: {
    alias: {
      '@': '/src'
    }
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: false
        // rewrite: path => path.replace(/^\/api/, '')
      },
      // WebSocket（Socket.IO）：必须开启 ws 透传
      '/socket.io': {
        target: 'http://localhost:8000',
        changeOrigin: false,
        ws: true
      }
    }
  }
});
