import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// base './' keeps the build usable from any sub-path (the app uses hash routing).
export default defineConfig({
  base: './',
  plugins: [react()],
  // adapters-demo.html is the M5 developer demo and the target of the adapter e2e stress test.
  // M13.4: React and the router are one vendor chunk; jQuery + DataTables (about a third of the former shared chunk) are their own chunk, fetched only by the pages that
  // show a table. ApexCharts stays a dynamic import. The warning limit sits just above the lazy ApexCharts chunk (526 kB) so any other large chunk is reported.
  build: {
    chunkSizeWarningLimit: 560,
    rollupOptions: {
      input: { main: resolve(__dirname, 'index.html'), adaptersDemo: resolve(__dirname, 'adapters-demo.html') },
      output: {
        manualChunks(id: string) {
          if (/node_modules\/(jquery|datatables\.net[^/]*)\//.test(id)) return 'datatables';
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|@remix-run\/router|scheduler)\//.test(id)) return 'react-vendor';
          return undefined;
        },
      },
    },
  },
  // 20 s per test: the Design System and Home route tests render large pages and exceeded the 5 s default on a loaded machine (Mac runs of 6.8).
  test: { environment: 'jsdom', include: ['tests/unit/**/*.test.ts?(x)'], testTimeout: 20000 },
});
