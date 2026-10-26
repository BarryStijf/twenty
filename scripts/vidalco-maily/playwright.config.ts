import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: 'browser.spec.ts',
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  use: {
    baseURL: 'http://127.0.0.1:4317',
    browserName: 'chromium',
    screenshot: 'only-on-failure',
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    },
  },
  outputDir: './test-results',
  webServer: {
    cwd: process.cwd(),
    command:
      'node node_modules/vite/bin/vite.js --config scripts/vidalco-maily/vite.config.mts',
    url: 'http://127.0.0.1:4317',
    timeout: 120_000,
    reuseExistingServer: false,
  },
});
