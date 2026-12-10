import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Builds the homepage renderer used by scripts/prerender.ts.
// Kept separate from vite.config.ts because the app config declares manualChunks
// that are incompatible with SSR externalisation.
export default defineConfig({
  plugins: [react()],
  ssr: { noExternal: ['react-helmet-async'] },
  build: {
    ssr: 'src/ssr/homeEntry.tsx',
    outDir: '.ssr-out',
    emptyOutDir: true,
    rollupOptions: { output: { format: 'es' } },
  },
});
