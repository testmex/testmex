# browser-mode-actions

Interact through the browser (CDP events) instead of dispatching synthetic events.

| Before                                                | After                                                                                        |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `fireEvent.click(el)`, `user.click(el)`, `el.click()` | `await locator.click()`                                                                      |
| `user.dblClick(el)`                                   | `await locator.dblClick()`                                                                   |
| `fireEvent.change(input, { target: { value: 'a' } })` | `await locator.fill('a')`                                                                    |
| `user.type(input, 'a')`                               | `await locator.fill('a')`, or `await userEvent.type(locator, 'a')` if each keystroke matters |
| `user.clear(input)`                                   | `await locator.clear()`                                                                      |
| `fireEvent.change(select, …)`, `user.selectOptions`   | `await locator.selectOptions('a')`                                                           |
| `user.hover(el)`, `fireEvent.mouseOver(el)`           | `await locator.hover()`                                                                      |
| `fireEvent.keyDown(el, { key: 'Escape' })`            | `await userEvent.keyboard('{Escape}')` (focus the element first if needed)                   |
| `user.tab()`                                          | `await userEvent.tab()`                                                                      |
| `user.upload(input, file)`                            | `await locator.upload(file)`                                                                 |
| `fireEvent.focus(el)`, `fireEvent.blur(el)`           | `await locator.click()`, `await userEvent.tab()`                                             |
| `fireEvent.submit(form)`                              | click on the submit button                                                                   |
| `debugElement.triggerEventHandler('click')`           | `await locator.click()`                                                                      |

- `userEvent` comes from `vitest/browser`. Remove `userEvent.setup()`.
- Every action is async: always `await`.
- Actions wait for the element to be visible, enabled, and not covered. If an action times out, the test found something that a user cannot do either. To check that a disabled button does nothing, assert that it is disabled, and keep the assertion on the callback with `await locator.click({ force: true })`.
- Fake timers: `vi.useFakeTimers()` can freeze code that actions rely on. Only fake what the test needs, e.g. `vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })`, and move time with `await vi.advanceTimersByTimeAsync(ms)`.
- If an event has no user-facing equivalent (e.g. `scroll`, `transitionend`), keep `dispatchEvent` on `locator.element()` and add on the line above: `// vitestify-ignore browser-mode-actions: <reason>`.
