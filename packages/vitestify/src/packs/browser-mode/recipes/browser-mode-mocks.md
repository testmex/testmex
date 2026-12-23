# browser-mode-mocks

In a browser, module namespaces are sealed: `vi.spyOn(namespace, 'fn')` throws. Spying on objects, instances, and prototypes still works.

```ts
import * as api from './api';

// Before
vi.spyOn(api, 'loadUser').mockResolvedValue(user);

// After
vi.mock('./api', { spy: true }); // at the top level of the file
vi.mocked(api.loadUser).mockResolvedValue(user);
```

`{ spy: true }` keeps the original implementation until it is overridden. `vi.restoreAllMocks()` does not bring it back: use `vi.mocked(api.loadUser).mockReset()`.
