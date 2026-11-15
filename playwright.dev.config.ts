import { defineConfig } from '@playwright/test';

// Same tests against the unminified dev server, so stack traces of page errors name real files and lines (used to diagnose fuzz findings).
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 240_000,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4174', browserName: 'chromium' },
  webServer: { command: 'npx vite --port 4174 --strictPort', url: 'http://localhost:4174', reuseExistingServer: false, timeout: 120_000 },
});
