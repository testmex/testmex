# browser-mode-assertions

Use assertions that retry instead of waiting, then reading the DOM.

| Before                                                | After                                                               |
| ----------------------------------------------------- | ------------------------------------------------------------------- |
| `expect(screen.getByText('a')).toBeInTheDocument()`   | `await expect.element(page.getByText('a')).toBeInTheDocument()`     |
| `expect(screen.queryByText('a')).toBeNull()`          | `await expect.element(page.getByText('a')).not.toBeInTheDocument()` |
| `await waitFor(() => expect(el).toHaveValue('a'))`    | `await expect.element(locator).toHaveValue('a')`                    |
| `await screen.findByText('a')`                        | `await expect.element(page.getByText('a')).toBeInTheDocument()`     |
| `expect(el.textContent).toBe('a')`                    | `await expect.element(locator).toHaveTextContent('a')`              |
| `expect(el.textContent).toContain('a')`               | `await expect.element(locator).toMatchTextContent('a')`             |
| `expect(screen.getAllByRole('row')).toHaveLength(3)`  | `await expect.element(page.getByRole('row')).toHaveLength(3)`       |
| `expect(el.classList.contains('a')).toBe(true)`       | `await expect.element(locator).toHaveClass('a')`                    |
| `await waitFor(() => expect(spy).toHaveBeenCalled())` | `await expect.poll(() => spy).toHaveBeenCalled()`                   |

- From Vitest 5, `toHaveTextContent('a')` is an exact match and does not accept a regular expression. The jest-dom behavior (substring or regular expression) is `toMatchTextContent`. With Vitest 4, `toHaveTextContent` still behaves like jest-dom.
- Keep the same strength: same matcher, same expected value, same number of assertions. Do not replace a precise matcher with `toBeTruthy()` or `toBeInTheDocument()`.
- A negative assertion (`not.toBeInTheDocument()`) passes right away if nothing happened yet. The same goes for a state that must not change (`toBeDisabled()` when it was already disabled). When it follows an action, first assert something that proves the action was handled.
- To compare a list of texts: `await expect.poll(() => locator.elements().map((el) => el.textContent)).toEqual(['a', 'b'])`.
- `File` objects are all equal in a browser: `toHaveBeenCalledWith([file])` accepts any file. Also compare names.
- By the time `await render(…)` returns, promises that a fake resolves right away are already settled. To assert a loading state, make the fake return a promise that the test resolves after the assertion.
- Assertions on spies after an awaited action usually do not need to retry: `expect(spy).toHaveBeenCalledWith(…)`.
