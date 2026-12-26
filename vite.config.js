import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE || '/',
  define: { __ON_VERCEL__: JSON.stringify(Boolean(process.env.VERCEL)) }, // see EDGE in src/lib/api.js
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom', 'react-helmet-async'],
          firebase: ['firebase/app', 'firebase/auth'],
        },
      },
    },
  },
});
