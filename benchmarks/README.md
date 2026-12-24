# Migration benchmark

Does vitestify help an agent that migrates a workspace from Jest to Vitest browser mode, compared to the same agent on its own?

## Results

Averages, with the latest version of each arm:

|                               | React: time | Cost  | Peak context | Angular: time | Cost  | Peak context |
| ----------------------------- | ----------- | ----- | ------------ | ------------- | ----- | ------------ |
| `bare`: no help               | 12.3 min    | $1.35 | 171k         | 10.6 min      | $1.31 | 153k         |
| `agent`: instructions         | 6.3 min     | $1.11 | 153k         | 7.8 min       | $1.17 | 151k         |
| `vitestify`, with subagents   | 5.0 min     | $1.28 | 81k          | 4.8 min       | $1.30 | 68k          |
| `vitestify`, up to the agent¹ | 6.2 min     | $1.06 | 138k         | 10.1 min      | $1.21 | 143k         |

¹ A single run each, and the handoff also became shorter. Both agents chose not to use subagents.

- **All arms finish the migration**, with all tests passing. vitestify makes it faster with subagents, not safer.
- **Without subagents, vitestify loses its lead on time and context**, and gets a bit cheaper.
- **A few migrated tests pass for the wrong reason**, in most arms: see [wrong reasons](./reports/wrong-reasons.md).
- **To keep a migrated repository up to date**, both find the same leftovers: for free with vitestify (2 s to detect, but its report runs all tests, which takes minutes), in 2 min for about $0.60 with an agent. See [upkeep](./reports/upkeep.md).

Details: [React](./reports/react.md), [Angular](./reports/angular.md), [limits](./reports/limits.md).

## Run

```sh
node bench.mjs --arm bare|agent|vitestify --name <name> --workspace react|angular
node compare.mjs
```

A run costs between $1 and $2. It happens in a copy of the workspace, in the temporary directory, next to its transcript. `results` has the raw data that `compare.mjs` reads.

- **Arms** get the same goal: same tests, same titles, no change to the code under test. `agent` also gets the [instructions](./instructions.md) with all the recipes of vitestify. `vitestify` gets the handoff.
- **Workspaces** are fixtures: do not format nor fix them, as injected bugs match their exact text. [React](./notary-workspace/README.md) has 217 tests, [Angular](./notary-angular-workspace/README.md) has 112.
- **`score.mjs`** does not rely on vitestify. It compares tests to Jest, runs them 3 times, looks for leftovers, and injects bugs that Jest catches (58 with React, 55 with Angular).
