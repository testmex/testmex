# rolled-back

These tests fail once migrated to Vitest, so they were restored as Jest tests (`.jest.cts` or `.jest.tsx`). The migrated attempt and its failure are given with each file.

1. Start from the attempt: most of the work is done in it. Write it to its `.spec.ts` or `.spec.tsx` path.
2. Fix what the failure says.
3. Delete the `.jest.*` file, and its snapshot (`__snapshots__/*.jest.*.snap`) if there is one.

When all files of a project fail with the same error, fix the Vitest config first, then handle files.

| Symptom                                                                               | Fix                                                                                                                                     |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `done() callback is deprecated`, or a test that takes `done`                          | Vitest does not wait for `done`: the test passes without asserting. Return a promise: `() => new Promise<void>((resolve, reject) => …)` |
| `is not a constructor` on a mock                                                      | `vi.fn(function () {…})` or `vi.fn(class {…})`: arrow functions cannot be used with `new`                                               |
| Mocked default export is `undefined`, or `No "default" export is defined on the mock` | A `vi.mock` factory returns the module: `() => ({ default: … })`                                                                        |
| `Cannot access 'x' before initialization` in a `vi.mock` factory                      | Create the value with `vi.hoisted(() => …)`                                                                                             |
| `vi.mock` call outside of the top level of the module                                 | Move it to the top level, or use `vi.doMock` and a dynamic `import()`                                                                   |
| `vi.isolateModules is not a function`                                                 | `vi.resetModules()`, then `await import('./module')`                                                                                    |
| `vi.importMock`/`vi.importActual` used without `await`                                | They are async: `await` them                                                                                                            |
| `require is not defined`, or `require()` that ignores mocks                           | `await import()`                                                                                                                        |
| `__mocks__` next to a package in `node_modules` is ignored                            | Unlike Jest, it needs an explicit `vi.mock('package')`                                                                                  |
| Calls recorded in `beforeAll` or at the top level are gone                            | From Vitest 5, `clearMocks` is `true` by default: record them in `beforeEach`                                                           |
| `mockReset()` brings the original implementation back                                 | This is how it works in Vitest: set the implementation again after the reset                                                            |
| Legacy fake timers                                                                    | `vi.useFakeTimers()`, without `{ legacyFakeTimers: true }`                                                                              |
| Dependency injection gets `undefined` (NestJS, TypeORM, decorators)                   | Vite does not emit decorator metadata. Transform with SWC: `plugins: [swc.vite()]` from `unplugin-swc`                                  |
| Snapshot mismatch                                                                     | Check that only the formatting differs, then update it with `-u`. Values come from Jest: never update without comparing                 |
