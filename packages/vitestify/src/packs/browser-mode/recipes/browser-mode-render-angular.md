# Render with Angular

`render` comes from `vitest-browser-angular`.

| Before                                                             | After                                                                                                 |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `TestBed.createComponent(A)`, then `fixture.detectChanges()`       | `const { fixture } = await render(A)`                                                                 |
| `setInput('a', 1)` before the first refresh                        | `await render(A, { inputs: { a: 1 } })`                                                               |
| `rerender({ inputs: { a: 2 } })`                                   | give a signal as input, `const a = signal(1)`, then `a.set(2)` and `await fixture.whenStable()`       |
| `componentInstance.saved.subscribe(spy)`, `{ on: { saved: spy } }` | `await render(A, { outputs: { saved: spy } })`                                                        |
| `render('<nt-a …></nt-a>', { imports: [A] })`                      | a host component in the test, with signals: `await render(Host)`                                      |
| `TestBed.configureTestingModule({ providers })`                    | the same before rendering, or `await render(A, { providers })`                                        |
| `RouterTestingHarness.create('/a')`                                | `await render(A, { withRouting: { routes, initialRoute: '/a' } })`, then `routerHarness` and `router` |

- **Refresh.** `render` and browser actions refresh by themselves. After any other update (calling a captured callback, emitting from a subject, flushing a request, setting a field), keep `await fixture.whenStable()`, or `fixture.detectChanges()` if the component is not notified (plain fields, outside of the zone), even if the test passes without it: an assertion that expects **nothing to change** would run before the refresh, and pass whatever happens. With [fake timers](./fake-timers.md), refresh after browser actions too.
- **Inputs.** Give only those that the test was setting. A shared setup with `inputs: { disabled }` replaces the default value, and no test notices when it breaks.
- **Zone.** Tests of an application that uses zone.js must not become zoneless, nor the opposite. From Angular 21, `TestBed` is zoneless without `provideZoneChangeDetection()`. If a zone.js project fails with `NG0100` or does not refresh, fix the setup file, not the tests.
- **`fakeAsync`, `waitForAsync`** can't contain `await`: use `vi.useFakeTimers()` in component tests. Keep `fakeAsync` in tests without DOM, with the global `it` and `beforeEach`, not those from `vitest`.
