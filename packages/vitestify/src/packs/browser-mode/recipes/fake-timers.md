# Fake timers in browser mode

While timers are faked, actions and assertions that retry **move the fake clock** by steps of 50ms. A test about an exact duration becomes flaky, even if it passes a few times. In such tests:

|           | React                                                                                  | Angular                                                                     |
| --------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Act       | `await act(() => (button.element() as HTMLElement).click())`                           | `(button.element() as HTMLElement).click()`, then `fixture.detectChanges()` |
| Move time | `await act(() => vi.advanceTimersByTime(ms))`                                          | `vi.advanceTimersByTime(ms)`, then `fixture.detectChanges()`                |
| Assert    | `expect(locator.element()).toHaveTextContent(…)`, `expect(locator.query()).toBeNull()` | the same                                                                    |

- Add `// vitestify-ignore browser-mode-actions: the fake clock must not move` above the action, and the same with `browser-mode-assertions` above assertions that are reported.
- With Angular, the automatic refresh waits for the fake clock. Without `fixture.detectChanges()` after **each** action, an assertion that expects the initial text to be back can read the DOM from before the first action, and pass whatever happens.
