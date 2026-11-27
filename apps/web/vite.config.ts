import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    // El paquete compartido se publica en CommonJS (lo consume la API Nest);
    // Rollup necesita incluirlo explícitamente para resolver sus exports.
    commonjsOptions: { include: [/game-config/, /node_modules/] },
  },
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: true } },
  },
});
