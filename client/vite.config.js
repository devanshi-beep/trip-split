import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const sharedProxy = {
  '/api': {
    target: 'http://localhost:5000',
    changeOrigin: true,
  },
  '/socket.io': {
    target: 'http://localhost:5000',
    ws: true,
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-motion': ['framer-motion'],
          'vendor-network': ['axios', 'socket.io-client'],
        },
      },
    },
  },
  server: {
    proxy: sharedProxy,
  },
  preview: {
    proxy: sharedProxy,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
    testTimeout: 12000,
  },
});
