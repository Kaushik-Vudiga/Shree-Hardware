import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
assert(
  process.env.SHREE_DEMO === 'local-only' &&
    (!process.env.NODE_ENV || process.env.NODE_ENV === 'development'),
  'Explicit development opt-in required',
);
assert(existsSync('.local/demo.env'), 'Run npm run demo:setup first');
const run = (...args) => {
  const result = spawnSync(process.execPath, args, {
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'development',
      SHREE_DEMO_WEB: 'isolated',
      NEXT_TELEMETRY_DISABLED: '1',
    },
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
};
run(process.env.npm_execpath, 'run', 'api');
run(
  'node_modules/concurrently/dist/bin/index.js',
  '-k',
  'node apps/api/dist/src/demo.js',
  'npm run dev -w @shree/web -- -p 3100',
);
