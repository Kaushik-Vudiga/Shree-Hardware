import { parseEnv } from 'node:util';
import { readFileSync } from 'node:fs';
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
