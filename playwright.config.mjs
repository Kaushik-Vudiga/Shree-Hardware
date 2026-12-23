import { parseEnv } from 'node:util';
import { readFileSync } from 'node:fs';
import { defineConfig } from '@playwright/test';
const browserChoice = process.env.SHREE_BROWSER;
const browserSettings = process.env.CI
  ? { channel: undefined }
  : browserChoice === 'firefox'
    ? { browserName: 'firefox' }
    : browserChoice === 'webkit'
      ? { browserName: 'webkit' }
      : browserChoice === 'edge'
        ? { channel: 'msedge' }
        : { channel: 'chrome' };

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  retries: 0,
  timeout: 60000,
  use: {
    actionTimeout: 8000,
    baseURL: 'http://127.0.0.1:3000',
    ...browserSettings,
    reducedMotion: 'reduce',
  },
  webServer: [
    {
      command: 'node --import ./database/test-env.mjs apps/api/dist/test/browser.js',
      env: {
        TEST_DATABASE_URL: parseEnv(readFileSync('.local/db.env', 'utf8')).TEST_DATABASE_URL,
        MIGRATION_DATABASE_URL: '',
        DATABASE_URL: '',
        DEMO_URL: '',
      },
      url: 'http://127.0.0.1:4000/api/v1/ready',
      timeout: 45000,
      stdout: 'ignore',
    },
    { command: 'npm run start -w @shree/web', url: 'http://127.0.0.1:3000', timeout: 45000 },
  ],
});
