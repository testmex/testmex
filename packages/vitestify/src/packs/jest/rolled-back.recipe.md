# rolled-back

These tests fail on Vitest, so they were restored as `.jest.cts` or `.jest.tsx`.

1. Write the attempt to its `.spec.ts` or `.spec.tsx` path, and fix what the failure says. If all files of a project fail with the same error, fix the Vitest config first.
2. Delete the `.jest.*` file, and its snapshot (`__snapshots__/*.jest.*.snap`).

Symptoms (there are more [with Angular](./rolled-back-angular.md)):

- `done() callback is deprecated`, or a test that takes `done`: Vitest does not wait for it, so the test passes without asserting. Return a promise: `() => new Promise<void>((resolve, reject) => …)`.
- `is not a constructor` on a mock: arrow functions can't be used with `new`. Use `vi.fn(function () {…})` or `vi.fn(class {…})`.
- `No "default" export is defined on the mock`, or a default export that is `undefined`: a `vi.mock` factory returns the module, `() => ({ default: … })`.
- `Cannot access 'x' before initialization` in a `vi.mock` factory: create the value with `vi.hoisted(() => …)`.
- `vi.mock` that is not at the top level: move it there, or use `vi.doMock` and `await import()`.
- `vi.isolateModules is not a function`: `vi.resetModules()`, then `await import('./module')`.
- `vi.importMock`, `vi.importActual`: they are async.
- `require is not defined`, or `require()` that ignores mocks: `await import()`.
- `__mocks__` next to `node_modules` is ignored: add `vi.mock('package')`.
- Calls recorded in `beforeAll` or at the top level are gone: from Vitest 5, `clearMocks` is `true` by default. Record them in `beforeEach`.
- `mockReset()` brings the original implementation back: set the mock implementation again after it.
- `Vitest never ends with this file`: `install()` from `@sinonjs/fake-timers` also fakes what Vitest needs. Pass `toNotFake: ['nextTick', 'queueMicrotask']`, or use `vi.useFakeTimers()`.
- Legacy fake timers: `vi.useFakeTimers()`, without options.
- Dependency injection gets `undefined` (NestJS, TypeORM): Vite does not emit decorator metadata. Add `swc.vite()` from `unplugin-swc` to the plugins.
- Snapshot mismatch: compare first, as values come from Jest. Only if nothing but the format differs, update with `-u`.
