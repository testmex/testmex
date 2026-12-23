# browser-mode-assertions

Use assertions that retry instead of waiting, then reading the DOM.

| Before                                                                              | After                                                                                         |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `expect(screen.getByText('a')).toBeInTheDocument()`, `await screen.findByText('a')` | `await expect.element(page.getByText('a')).toBeInTheDocument()`                               |
| `expect(screen.queryByText('a')).toBeNull()`                                        | `await expect.element(page.getByText('a')).not.toBeInTheDocument()`                           |
| `await waitFor(() => expect(el).toHaveValue('a'))`                                  | `await expect.element(locator).toHaveValue('a')`                                              |
| `expect(el.textContent).toBe('a')`                                                  | `await expect.element(locator).toHaveTextContent('a')`                                        |
| `expect(el.textContent).toContain('a')`, `toHaveTextContent` from jest-dom          | `await expect.element(locator).toMatchTextContent('a')`                                       |
| `expect(screen.getAllByRole('row')).toHaveLength(3)`                                | `await expect.element(page.getByRole('row')).toHaveLength(3)`                                 |
| `expect(el.classList.contains('a')).toBe(true)`                                     | `await expect.element(locator).toHaveClass('a')`                                              |
| `await waitFor(() => expect(spy).toHaveBeenCalled())`                               | `await expect.poll(() => spy).toHaveBeenCalled()`                                             |
| a list of texts                                                                     | `await expect.poll(() => locator.elements().map((el) => el.textContent)).toEqual(['a', 'b'])` |

- If timers are faked, read [fake timers](./fake-timers.md) first.
- With Vitest 4, there is no `toMatchTextContent`: `toHaveTextContent` behaves like jest-dom. From Vitest 5, it is an exact match.
- Keep the same strength: same matcher, same expected value.
- An assertion that is already true before the action (`not.toBeInTheDocument()`, `toBeDisabled()` when it was disabled) passes right away. First assert something that proves that the action was handled.
- After an awaited action, spies do not need to retry: `expect(spy).toHaveBeenCalledWith(…)`.
- `File` objects are all equal in a browser: `toHaveBeenCalledWith([file])` accepts any file. Also compare names.
- When `await render(…)` returns, promises that fakes resolve right away are settled. To assert a loading state, make the test resolve the promise after the assertion.
