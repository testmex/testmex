# Render with React

| Before                                       | After                                                                            |
| -------------------------------------------- | -------------------------------------------------------------------------------- |
| `render(<A />)` from Testing Library         | `await render(<A />)` from `vitest-browser-react`                                |
| `rerender(<A />)`, `unmount()`               | `await rerender(<A />)`, `await unmount()`                                       |
| `renderHook(() => useA())`, `act(() => {…})` | `const { result, act } = await renderHook(() => useA())`, `await act(() => {…})` |

Keep `act` around updates that are not browser actions (calling a captured callback, emitting an event, moving time), even if the test passes without it: an assertion that expects **nothing to change** would run before React renders, and pass whatever happens. Without a hook, get it with `const { act } = await renderHook(() => null)`.
