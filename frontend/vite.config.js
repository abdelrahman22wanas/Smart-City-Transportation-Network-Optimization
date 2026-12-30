import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // MapLibre's worker is an ES module that imports a shared chunk.
  worker: { format: 'es' },
  build: { target: 'es2022' },
});
