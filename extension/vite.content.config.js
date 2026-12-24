import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

/**
 * Dedicated Vite build for the MV3 Content Script + Floating Widget.
 * - Uses `@vitejs/plugin-react` so JSX inside `src/content/widget/` compiles cleanly.
 * - Defines `process.env.NODE_ENV` so React runs in production mode inside classic IIFE bundles.
 * - Outputs a single self-contained `dist/content.js` with zero ES `import` statements.
 */
export default defineConfig({
  publicDir: false,
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    sourcemap: true,
    lib: {
      entry: resolve(__dirname, 'src/content/contentScript.js'),
      name: 'PriceLensContentScript',
      formats: ['iife'],
      fileName: () => 'content.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});
