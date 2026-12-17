/**
 * @file Vite + Tailwind v4 configuration for NutriTrack AI mobile & PWA app.
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react-dom') || id.includes('/react/') || id.includes('scheduler')) {
              return 'vendor-react';
            }
            if (id.includes('react-router') || id.includes('@tanstack/react-query')) {
              return 'vendor-router-query';
            }
            if (id.includes('@capacitor-community/sqlite') || id.includes('jeep-sqlite')) {
              return 'vendor-sqlite';
            }
            if (id.includes('@capacitor/')) {
              return 'vendor-capacitor';
            }
            if (id.includes('@radix-ui/')) {
              return 'vendor-radix';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            if (id.includes('/zod/')) {
              return 'vendor-zod';
            }
          }
          return undefined;
        },
      },
    },
  },
});
