import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/',
  plugins: [react()],
  build: {
    target: 'es2019',
    cssMinify: true,
    rollupOptions: {
      output: {
        manualChunks: { vendor: ['react', 'react-dom'], db: ['dexie'] },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/tests/**/*.test.ts'],
  },
});
