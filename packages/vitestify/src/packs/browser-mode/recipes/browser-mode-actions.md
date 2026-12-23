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
- Fake timers: while timers are faked, an action or an assertion that retries **moves the fake clock** by steps of 50ms until it is done. A test that checks an exact duration is then flaky, even if it passes a few times. In such tests, trigger the action in a way that does not wait for the browser (`act(() => (button.element() as HTMLElement).click())`, with `// vitestify-ignore browser-mode-actions: the fake clock must not move`), assert without retrying (`expect(locator.query()).toBeNull()`, `expect(locator.element()).toHaveTextContent(…)`), and move time with `await act(() => vi.advanceTimersByTime(ms))`. With Angular, there is no `act`: call `fixture.detectChanges()` after the click, and after `vi.advanceTimersByTime(ms)`.
- The mouse and the focus are real. `Enter` presses the button that has the focus: move the focus away first if the test is about another handler. The pointer stays where the last click was, so prefer `userEvent.tab()` to test the focus without hovering.
- A click lands in the middle of the element. To click on a backdrop that is behind a dialog, use a corner: `await locator.click({ position: { x: 1, y: 1 } })`.
- Files can't be dragged from outside of the page: keep `dispatchEvent` with a real `DataTransfer`, and an ignore comment (see below).
- If an event has no user-facing equivalent (e.g. `scroll`, `transitionend`), keep `dispatchEvent` on `locator.element()` and add on the line above: `// vitestify-ignore browser-mode-actions: <reason>`.
