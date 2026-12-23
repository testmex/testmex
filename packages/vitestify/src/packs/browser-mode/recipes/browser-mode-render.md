# browser-mode-render

Render with `vitest-browser-react` or `vitest-browser-angular`, and query with locators instead of Testing Library.

## Queries

| Before                                              | After                                                                       |
| --------------------------------------------------- | --------------------------------------------------------------------------- |
| `screen.getByRole('button', { name: /save/i })`     | `page.getByRole('button', { name: /save/i })`                               |
| `screen.queryByText('a')`, `screen.findByText('a')` | `page.getByText('a')` (a locator is lazy: it never throws until it is used) |
| `screen.getAllByRole('row')`                        | `page.getByRole('row')` with `.all()`, `.nth(i)`, `.first()`                |
| `within(row).getByText('a')`                        | `row.getByText('a')`                                                        |

- Text matching: from Vitest 5, string locators match exactly by default, like Testing Library. With Vitest 4, they match substrings: use `{ exact: true }`.
- The label of a control that is inside its `<label>` includes the text of the control: options of a `<select>`, content of a `<textarea>`. Use the role and the name: `page.getByRole('combobox', { name: 'Type' })`.
- Locators are strict: an action or an assertion on a locator that matches several elements throws. Narrow the locator like a user would (role and name, or parent). Use `.nth()` last.
- `querySelector` and `debugElement.query`, including in helpers and page objects: prefer a role, a label, or a text. If nothing accessible identifies the element, use `page.getByTestId()` when there is already a test id. Otherwise, `page.elementLocator(container.querySelector('.a')!)` turns an element into a locator. Do not edit the code under test.
- Shared helpers (drivers, page objects) go first: tests that use them depend on their new async signature.

## React

| Before                                                    | After                                                                                    |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `import { render, screen } from '@testing-library/react'` | `import { render } from 'vitest-browser-react'`, `import { page } from 'vitest/browser'` |
| `render(<A />)`                                           | `await render(<A />)`                                                                    |
| `rerender(<A />)`, `unmount()`                            | `await rerender(<A />)`, `await unmount()`                                               |
| `renderHook(() => useA())`, `act(() => {…})`              | `const { result, act } = await renderHook(() => useA())`, `await act(() => {…})`         |

- `render`, `rerender`, `unmount`, and `act` are async. Tests and helpers that call them have to be `async` and awaited.
- Keep `act` around updates that are not browser actions (calling a captured callback, emitting an event, moving time), even if the test passes without it. Otherwise, the next assertion can run before React renders the update, and one that expects **nothing to change** passes whatever happens. If the test has no hook, get it from an empty one: `const { act } = await renderHook(() => null)`.

## Angular

| Before                                                                                              | After                                                                                                 |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `import { render, screen } from '@testing-library/angular'`                                         | `import { render } from 'vitest-browser-angular'`, `import { page } from 'vitest/browser'`            |
| `TestBed.createComponent(A)`, then `fixture.detectChanges()`                                        | `const { fixture } = await render(A)`                                                                 |
| `fixture.componentRef.setInput('a', 1)` before the first refresh, `render(A, { inputs: { a: 1 } })` | `await render(A, { inputs: { a: 1 } })`                                                               |
| `rerender({ inputs: { a: 2 } })`                                                                    | give a signal as input, `const a = signal(1)`, then `a.set(2)` and `await fixture.whenStable()`       |
| `fixture.componentInstance.saved.subscribe(spy)`, `render(A, { on: { saved: spy } })`               | `await render(A, { outputs: { saved: spy } })`                                                        |
| `render('<nt-a …></nt-a>', { imports: [A] })`                                                       | a host component in the test, with signals: `await render(Host)`                                      |
| `TestBed.configureTestingModule({ providers })`                                                     | the same, before rendering, or `await render(A, { providers })`                                       |
| `RouterTestingHarness.create('/a')`                                                                 | `await render(A, { withRouting: { routes, initialRoute: '/a' } })`, then `routerHarness` and `router` |

- `render` refreshes automatically (`fixture.autoDetectChanges()`) and waits for the fixture to be stable. Browser actions followed by an assertion that retries do not need `fixture.detectChanges()`.
- With fake timers, this automatic refresh waits for the fake clock, so the DOM can be outdated after a browser action. Call `fixture.detectChanges()` after each action. Otherwise, an assertion that expects **the text to be back to what it was** (click twice, then expect the initial label) can read the DOM from before the first click, and pass whatever happens.
- Keep a refresh after updates that are not browser actions (calling a captured callback, emitting from a subject, flushing a request, setting a field, moving time), even if the test passes without it: `await fixture.whenStable()`, or `fixture.detectChanges()` when timers are faked or when the component is not notified (plain fields, outside of the zone). Otherwise, an assertion that expects **nothing to change** runs before the refresh, and passes whatever happens.
- Give a component only the inputs that the test was setting. If a single test changes an input, give the signal in that test only: a shared setup with `inputs: { disabled }` replaces the default value of the component, and no test notices when that default breaks.
- Keep the change detection of the application: tests of an application that uses zone.js must not become zoneless, nor the opposite. From Angular 21, `TestBed` is zoneless unless `provideZoneChangeDetection()` is provided. If tests of a zone.js project fail with `NG0100` or do not refresh, fix the setup file instead of adding refreshes or changing host components.
- `fakeAsync` and `waitForAsync` cannot contain `await`, so they do not work with locators. Use `vi.useFakeTimers()` in component tests, and keep `fakeAsync` in tests that have no DOM (services). With `fakeAsync`, `it` and `beforeEach` must be the globals: do not import them from `vitest`.
