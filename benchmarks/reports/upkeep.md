# Is anything left to migrate?

Later, once a repository is on Vitest browser mode, who finds what slipped in: vitestify, or an agent with the [instructions](../instructions.md)?

The workspace has 472 test files (2,170 tests, 10 domains copied from the React workspace), all green. It exists in three versions: clean, with 20 [planted leftovers](../upkeep/leftovers.mjs), and with the 2 silent ones repeated in all domains.

|                                              | vitestify                                    | Agent (2 runs each) |
| -------------------------------------------- | -------------------------------------------- | ------------------- |
| Clean: false alarms                          | none in `--report`, 20 in `--check`¹         | none                |
| 18 leftovers that leave a trace in the code  | 12 with `--report`, 18 with `--cleanup`²     | 18, 18, 18, 18      |
| 2 silent ones³, in a single domain           | 0                                            | 2, 2                |
| 2 silent ones³, in all domains               | 0                                            | 0, 0                |
| `@swc/core`, unused since Jest (not planted) | missed                                       | found in all 6 runs |
| Time                                         | 2 s to detect, 3 to 7 min to run `--report`⁴ | 1.2 to 2.1 min      |
| Cost                                         | $0                                           | $0.41 to $0.93      |

1. Tests that were already skipped, as there is no Jest baseline to compare with.
2. `--cleanup` finds Jest configs, dependencies, and types, but it refuses to run after such a `--check`. Its code was called directly here.
3. A callback that is not awaited, and `File` objects that are all equal in a browser. The first test checks nothing, and the second accepts any file.
4. It runs all tests, one project at a time. The agent did not run any.

- **Both find the same things**, because the agent searches for the same patterns, with scripts it writes each time.
- **The agent finds silent mistakes by comparing domains**, not by reading: it misses them when they are everywhere. Such similar domains make it look better than it would on a real repository.
- **vitestify also fixes** what it can: it migrated the remaining Jest test and added missing imports. It did not change the clean workspace, once `watch: false` was in the root config: it adds it, though nothing needs it.

Limits: leftovers were chosen by the authors of vitestify, from the instructions. The clean workspace was migrated with vitestify.

```sh
cd ../upkeep
node create-workspace.mjs --base <migrated React workspace> --out <directory> --leftovers
node ask-agent.mjs --workspace <directory> --name <name>
node score.mjs --planted <directory>.planted.json <run.json>
```
