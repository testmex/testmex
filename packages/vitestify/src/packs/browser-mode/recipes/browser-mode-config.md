# browser-mode-config

Run component tests in a real browser instead of an emulated DOM.

1. Install what is missing: `vitest`, `@vitest/browser-playwright`, `playwright`, and `vitest-browser-react` or `vitest-browser-angular`.
2. In the Vitest config, replace `environment: 'jsdom'`:

```ts
import { playwright } from '@vitest/browser-playwright';

test: {
  browser: {
    enabled: true,
    headless: true,
    provider: playwright(),
    instances: [{ browser: 'chromium' }],
  },
},
// React only. Otherwise, the first run discovers them, reloads, and can fail.
optimizeDeps: {
  include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'vitest-browser-react'],
},
```

3. From `setupFiles`, remove `@testing-library/jest-dom` (Vitest has its own DOM matchers) and the `cleanup()` of Testing Library (`render` does it). Keep `setupTestBed()` from Analog.

If something fails in the browser:

- `process`, `global`, and `require` do not exist. For `process.env.X` in the code under test, use `define: { 'process.env.X': JSON.stringify('…') }`.
- Tests that need Node (`node:*`, server code) go to another project of the same config. Match existing file names with `include`, do not rename them:

```ts
test: {
  projects: [
    { extends: true, test: { name: 'node', environment: 'node', include: ['src/**/*.node.spec.ts'] } },
    { extends: true, test: { name: 'browser', include: ['src/**/*.spec.tsx'], browser: { /* as above */ } } },
  ],
}
```
