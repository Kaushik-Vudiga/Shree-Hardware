import tseslint from 'typescript-eslint';
import next from 'eslint-config-next/core-web-vitals';
export default [
  { ignores: ['**/dist/**', '**/.next/**', '**/generated/**', '**/next-env.d.ts'] },
  ...tseslint.configs.recommended,
  ...next.map((c) => ({ ...c, files: ['apps/web/**/*.{ts,tsx}', 'packages/ui/**/*.tsx'] })),
  { settings: { next: { rootDir: 'apps/web/' } } },
];
