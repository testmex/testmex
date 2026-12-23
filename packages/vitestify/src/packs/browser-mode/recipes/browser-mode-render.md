# browser-mode-render

Render with `vitest-browser-react` and query with locators instead of Testing Library.

| Before                                                    | After                                                                                    |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `import { render, screen } from '@testing-library/react'` | `import { render } from 'vitest-browser-react'`, `import { page } from 'vitest/browser'` |
| `render(<A />)`                                           | `await render(<A />)`                                                                    |
| `screen.getByRole('button', { name: /save/i })`           | `page.getByRole('button', { name: /save/i })`                                            |
| `screen.queryByText('a')`, `screen.findByText('a')`       | `page.getByText('a')` (a locator is lazy: it never throws until it is used)              |
| `screen.getAllByRole('row')`                              | `page.getByRole('row')` with `.all()`, `.nth(i)`, `.first()`                             |
| `within(row).getByText('a')`                              | `row.getByText('a')`                                                                     |
| `rerender(<A />)`, `unmount()`                            | `await rerender(<A />)`, `await unmount()`                                               |
| `renderHook(() => useA())`, `act(() => {…})`              | `const { result, act } = await renderHook(() => useA())`, `await act(() => {…})`         |

- `render`, `rerender`, `unmount`, and `act` are async. Tests and helpers that call them have to be `async` and awaited.
- Keep `act` around updates that are not browser actions (calling a captured callback, emitting an event, moving time), even if the test passes without it. Otherwise, the next assertion can run before React renders the update, and one that expects **nothing to change** passes whatever happens. If the test has no hook, get it from an empty one: `const { act } = await renderHook(() => null)`.
- Text matching: from Vitest 5, string locators match exactly by default, like Testing Library. With Vitest 4, they match substrings: use `{ exact: true }`.
- The label of a control that is inside its `<label>` includes the text of the control: options of a `<select>`, content of a `<textarea>`. Use the role and the name: `page.getByRole('combobox', { name: 'Type' })`.
- Locators are strict: an action or an assertion on a locator that matches several elements throws. Narrow the locator like a user would (role and name, or parent). Use `.nth()` last.
- `container.querySelector('.a')`: prefer a role, a label, or a text. If nothing accessible identifies the element, use `page.getByTestId()` when there is already a test id. Otherwise, `page.elementLocator(container.querySelector('.a')!)` turns an element into a locator. Do not edit the code under test.
- Shared helpers (drivers, page objects) go first: tests that use them depend on their new async signature.
