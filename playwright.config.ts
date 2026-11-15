import { defineConfig } from '@playwright/test';

// e2e runs against the production build served by `vite preview` (hash routing, base './').
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  fullyParallel: true,
  reporter: [['list']],
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFileName}/{arg}{ext}',   // visual regression baselines (tests/e2e/visual), updated only by `npm run test:visual:update`
  use: { baseURL: 'http://localhost:4173', browserName: 'chromium' },
  webServer: { command: 'npm run build && npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: false, timeout: 180_000, stdout: 'pipe', stderr: 'pipe' },
});
