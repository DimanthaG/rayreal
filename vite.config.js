import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE || '/',
  build: {
    // Vite 6's default. Vite 8's (Chrome 111, Safari/iOS 16.4) would drop older phones our visitors still use.
    target: ['es2020', 'chrome87', 'edge88', 'firefox78', 'safari14'],
    rolldownOptions: {
      output: {
        // Long-lived vendor chunks. Each group also takes its dependencies; the higher priority wins shared ones.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router-dom|react-helmet-async)[\\/]/, priority: 2 },
            { name: 'firebase', test: /node_modules[\\/](firebase|@firebase)[\\/]/, priority: 1 },
          ],
        },
      },
    },
  },
});
