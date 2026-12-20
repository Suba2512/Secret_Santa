import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  define: {
    // Required by amazon-cognito-identity-js in browser bundles
    global: 'globalThis',
  },
  build: {
    sourcemap: false,
    minify: 'esbuild',
    target: 'es2020',
  },
});
