# browser-mode-mocks

In a browser, module namespaces are native and sealed: `vi.spyOn(namespace, 'fn')` throws.

```ts
// Before
import * as api from './api';
vi.spyOn(api, 'loadUser').mockResolvedValue(user);

// After
import * as api from './api';
vi.mock('./api', { spy: true });
vi.mocked(api.loadUser).mockResolvedValue(user);
```

- `vi.mock` goes at the top level of the file, and its path is the one of the mocked module, relative to the test.
- `{ spy: true }` keeps the original implementation until it is overridden. `vi.restoreAllMocks()` does not restore automocks: if tests of the file rely on the original implementation, call `vi.mocked(api.loadUser).mockReset()`.
- Spying on objects, instances, and prototypes (`vi.spyOn(repository, 'save')`, `vi.spyOn(Storage.prototype, 'setItem')`) still works.
