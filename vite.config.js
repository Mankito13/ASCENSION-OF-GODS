import { defineConfig } from 'vite';

/**
 * Strips the fallback browser importmap during Vite dev/build so `three` is always
 * resolved from local `node_modules` and bundled 100% offline into `dist/` for
 * Android (Capacitor), PC (Electron / Steam / Epic), and Web deployments.
 */
function stripImportMapPlugin() {
  return {
    name: 'aog-strip-importmap',
    transformIndexHtml(html) {
      return html.replace(/<script\s+type="importmap">[\s\S]*?<\/script>\s*/i, '');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [stripImportMapPlugin()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    chunkSizeWarningLimit: 1100,
    target: ['es2020', 'chrome90', 'safari15'],
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
