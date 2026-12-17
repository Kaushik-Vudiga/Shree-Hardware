import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  retries: 0,
  timeout: 60000,
  use: {
    actionTimeout: 8000,
    baseURL: 'http://127.0.0.1:3000',
    channel: process.env.CI
      ? undefined
      : process.env.SHREE_BROWSER === 'edge'
        ? 'msedge'
        : 'chrome',
    reducedMotion: 'reduce',
  },
  webServer: [
    {
      command:
        'node --env-file=.local/db.env --import ./database/test-env.mjs apps/api/dist/test/browser.js',
      url: 'http://127.0.0.1:4000/api/v1/ready',
      timeout: 45000,
      stdout: 'ignore',
    },
    { command: 'npm run start -w @shree/web', url: 'http://127.0.0.1:3000', timeout: 45000 },
  ],
});
