# Tests that pass for the wrong reason

All tests of all migrations pass. To find those that would also pass with broken code, we generated small bugs that Jest catches (588 with React, 238 with Angular) and ran them against each migration.

| Migrated test                                      | What it misses                       | Where                                 | Cause                                                                       |
| -------------------------------------------------- | ------------------------------------ | ------------------------------------- | --------------------------------------------------------------------------- |
| React, reading tracker                             | an update that should change nothing | 1 `vitestify` run of 13               | `act` was removed: it asserts before React renders                          |
| Angular, confirm button: "on the second click"     | a label that stays outdated          | 1 `agent` and 2 `vitestify` runs of 9 | fake timers delay the refresh: it reads the DOM from before the first click |
| Angular, autocomplete: "once the user stops"       | a debounce that does not restart     | the `vitestify` run of round 3        | a single event instead of one per keystroke                                 |
| Angular, confirm button: default value of an input | a wrong default                      | 9 runs of 9                           | the shared setup always gives the input. Not a wrong reason, but a loss     |

- **Recipes were at fault for the confirm button**: they said that clicks need no refresh, then, in round 3, that only tests about a duration do. The two `bare` runs avoided it.
- The run of round 3 is the weakest with Angular: it misses 4 bugs of 238, and others 1 or 2. With React, it catches them all.
- With what the recipe now says, both tests of round 3 fail with the bugs, and pass without. No agent tried this wording yet.
- `--check` now warns about lost `act` calls. Nothing detects the other cases.
- In React, three more misses are about a duration of 5,000 or 5,001ms. At least two are harmless: tests use the constant of the code.
- Each bug was tried once, so intermittent cases can be missing. Bugs related to timers were tried 3 more times with Angular in the first runs, without finding anything new, nor the outdated label again.
