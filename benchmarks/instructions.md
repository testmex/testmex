# Migrating tests from Jest to Vitest

## Rules

- Do not add, remove, rename, skip, or focus tests, and do not weaken their assertions.
- Do not edit the code under test.

## Steps

1. List the projects: each `jest.config.ts` next to a `tsconfig.json` is one. Run Jest once to know which tests exist, so that you can compare at the end.
2. Install what is missing: `vitest`, `vite-tsconfig-paths` (path aliases), `@vitejs/plugin-react` (React projects), `@analogjs/vite-plugin-angular` and `@analogjs/vitest-angular` (Angular projects), and what browser mode needs (see below).
3. Create a `vitest.config.mts` in each project:

```ts
import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    watch: false,
    include: ['**/*.{test,spec}.{ts,tsx}'],
    setupFiles: [], // the equivalent of `setupFilesAfterEnv`
  },
});
```

   With Angular, add `angular({ jit: false })` from `@analogjs/vite-plugin-angular` to the plugins, and replace the setup of `jest-preset-angular` with a setup file:

```ts
import '@angular/compiler';
import '@analogjs/vitest-angular/setup-zone'; // only with zone.js, requires `globals: true`
import { provideZoneChangeDetection } from '@angular/core'; // only with zone.js
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed';

setupTestBed({
  zoneless: false, // only with zone.js
  providers: [provideZoneChangeDetection()], // only with zone.js
  errorOnUnknownElements: true, // the options that were given to `jest-preset-angular`
});
```

4. Migrate test files, their helpers, `__mocks__`, and setup files. Most of it is mechanical: script it.
   - Import what is used from `vitest`: `import { describe, expect, it, vi } from 'vitest';`
   - `jest.*` → `vi.*` (`jest.fn`, `jest.spyOn`, `jest.mock`, fake timers…), `jest.requireActual` → `await vi.importActual`, `jest.setTimeout(n)` → `vi.setConfig({ testTimeout: n })`
   - `jest.Mock`, `jest.Mocked<T>`, `jest.MockedFunction<T>` → `Mock`, `Mocked<T>`, `MockedFunction<T>` from `vitest`
   - `fit`, `xit`, `xdescribe` → `it.only`, `it.skip`, `describe.skip`
5. Run `npx vitest run --config vitest.config.mts` from each project, and fix failures using the "Failures after the migration" section.
6. Migrate component tests to browser mode with the recipes below: config, render, actions, assertions, mocks.
7. Remove Jest configs, setup files, and dependencies that are not used anymore.
8. Check that you are done: same number of tests with the same titles as with Jest, no test newly skipped, no assertion lost, nothing left from Jest nor Testing Library, and all projects are green.

There are more files than what fits comfortably in one context. If you use subagents, give each of them one project and this file.
