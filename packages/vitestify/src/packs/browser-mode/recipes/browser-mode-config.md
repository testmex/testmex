# browser-mode-config

Run component tests in a real browser instead of an emulated DOM.

1. Install what is missing: `vitest`, `@vitest/browser-playwright`, `playwright`, and the renderer of the framework (`vitest-browser-react`, `vitest-browser-angular`).
2. Update the Vitest config of the project:

```ts
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // remove: environment: 'jsdom'
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
    },
  },
});
```

3. Remove `@testing-library/jest-dom` from `setupFiles`: Vitest ships its own DOM matchers.
4. Remove the setup file that calls `cleanup()` from Testing Library: `vitest-browser-react` cleans up before each test. Keep the setup file that calls `setupTestBed()` from Analog.

If some tests of the project cannot run in a browser (they import `node:*`, or server code), split the project instead of keeping an emulated DOM:

```ts
test: {
  projects: [
    { extends: true, test: { name: 'node', environment: 'node', include: ['src/**/*.node.spec.ts'] } },
    { extends: true, test: { name: 'browser', include: ['src/**/*.spec.tsx'], browser: { /* as above */ } } },
  ],
}
```

Do not rename test files for this: write `include` patterns that match the existing names.

The first run reloads tests, and can make them fail, when Vite discovers dependencies while they run. List them from the start. With React:

```ts
optimizeDeps: {
  include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'vitest-browser-react'],
},
```

`process`, `global`, and `require` do not exist in a browser. If the code under test reads `process.env.X`, use `define: { 'process.env.X': JSON.stringify('…') }` in the config.
