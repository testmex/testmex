# browser-mode-actions

Interact through the browser instead of dispatching synthetic events. `userEvent` comes from `vitest/browser`, without `setup()`. Always `await` actions.

| Before                                                              | After                                                                                  |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `fireEvent.click(el)`, `el.click()`, `triggerEventHandler('click')` | `await locator.click()`                                                                |
| `user.dblClick(el)`                                                 | `await locator.dblClick()`                                                             |
| `fireEvent.change(input, { target: { value: 'a' } })`, `user.type`  | `await locator.fill('a')`, or `userEvent.type(locator, 'a')` if each keystroke matters |
| `user.clear(input)`                                                 | `await locator.clear()`                                                                |
| `fireEvent.change(select, …)`, `user.selectOptions`                 | `await locator.selectOptions('a')`                                                     |
| `user.hover(el)`, `fireEvent.mouseOver(el)`                         | `await locator.hover()`                                                                |
| `fireEvent.keyDown(el, { key: 'Escape' })`                          | `await userEvent.keyboard('{Escape}')`, once the element has the focus                 |
| `user.tab()`, `fireEvent.blur(el)`                                  | `await userEvent.tab()`                                                                |
| `user.upload(input, file)`                                          | `await locator.upload(file)`                                                           |
| `fireEvent.submit(form)`                                            | click on the submit button                                                             |

- If timers are faked, read [fake timers](./fake-timers.md) first.
- An action waits for the element to be visible, enabled, and not covered. If it times out, a user can't do it either. To check that a disabled button does nothing, assert that it is disabled, then `await locator.click({ force: true })` and keep the assertion on the callback.
- The mouse and the focus are real. `Enter` presses the button that has the focus, and the pointer stays where the last click was: prefer `userEvent.tab()` to focus without hovering.
- A click lands in the middle of the element. For a backdrop behind a dialog: `await locator.click({ position: { x: 1, y: 1 } })`.
- Events that a user can't trigger from the page (`scroll`, `transitionend`, dragging files with a real `DataTransfer`): keep `dispatchEvent` on `locator.element()`, with a `vitestify-ignore` comment.
