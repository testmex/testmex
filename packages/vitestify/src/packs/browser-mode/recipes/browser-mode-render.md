# browser-mode-render

Render with `vitest-browser-react` or `vitest-browser-angular`: see [React](./browser-mode-render-react.md) or [Angular](./browser-mode-render-angular.md).

Query with locators, from `import { page } from 'vitest/browser'`:

| Before                                              | After                                                        |
| --------------------------------------------------- | ------------------------------------------------------------ |
| `screen.getByRole('button', { name: /save/i })`     | `page.getByRole('button', { name: /save/i })`                |
| `screen.queryByText('a')`, `screen.findByText('a')` | `page.getByText('a')` (lazy: it does not throw until used)   |
| `screen.getAllByRole('row')`                        | `page.getByRole('row')` with `.all()`, `.nth(i)`, `.first()` |
| `within(row).getByText('a')`                        | `row.getByText('a')`                                         |

- Migrate helpers that query (drivers, page objects) first: they become async.
- `querySelector`, `debugElement.query`: prefer a role, a label, or a text, then `page.getByTestId()` if there is already a test id. Last, turn the element into a locator: `page.elementLocator(container.querySelector('.a')!)`.
- Locators are strict: using one that matches several elements throws. Narrow it by role, name, or parent, and use `.nth()` last.
- With Vitest 4, strings match substrings: use `{ exact: true }`. From Vitest 5, they match exactly, like Testing Library.
- When a control is inside its `<label>`, the label includes its content (options, text). Use `page.getByRole('combobox', { name: 'Type' })`.
