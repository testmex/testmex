# Migration benchmark

Does vitestify help an agent that migrates a workspace from Jest to Vitest, compared to the same agent on its own?

## Arms

All arms get the same goal: all tests on Vitest, component tests in browser mode, same tests with the same titles, no change to the code under test.

| Arm         | What the agent gets in addition                                                     |
| ----------- | ----------------------------------------------------------------------------------- |
| `bare`      | nothing                                                                             |
| `agent`     | `MIGRATION.md`: [instructions](./instructions.md) and all the recipes of vitestify  |
| `vitestify` | `vitestify --report --with browser-mode`, then the handoff that vitestify generated |

There are two workspaces. Do not format nor fix them: they are fixtures, and mutants match their exact text.

- `react` (`notary-workspace`): 8 projects, 47 test files, and 217 tests: NestJS, DOM, React components and hooks, snapshots, fake timers, module mocks, `it.each`, `done` callbacks…
- `angular` (`notary-angular-workspace`): 3 projects, 24 test files, and 112 tests: zone.js and zoneless, `OnPush` and `Eager`, `fakeAsync`, HTTP, router, forms, directives, snapshots… One component has a real change detection bug, which its test hides.

## Run

```sh
node bench.mjs --arm vitestify --name vitestify-1
node bench.mjs --arm vitestify --name angular-vitestify-1 --workspace angular
node compare.mjs
```

Each run happens in a new copy of the workspace in the temporary directory. The transcript is kept next to it, and the result goes to `results`. Runs cost between $1 and $2.

## Score

`score.mjs` does not rely on vitestify, as its `--check` is part of what is evaluated. It compares titles and statuses to a run of Jest on the original workspace, runs tests 3 times to find flaky ones, looks for leftovers and lost assertions, and injects bugs in the code under test: 58 with React, 55 with Angular. Jest catches all of them (`node score.mjs --validate --workspace react|angular`), so migrated tests have to.

With Angular, 16 of the bugs are about change detection, and the score also checks that each project still runs with zone.js, or without.

## Results: React

Two rounds, on the same model. Averages:

|                      | Round 1 `agent` (3 runs) | Round 1 `vitestify` (3) | Round 2 `bare` (2) | Round 2 `agent` (2) | Round 2 `vitestify` (2) |
| -------------------- | ------------------------ | ----------------------- | ------------------ | ------------------- | ----------------------- |
| Time (min)           | 10.5                     | 14.5                    | 12.3               | 6.3                 | 5.0                     |
| Cost (USD)           | 1.49                     | 1.44                    | 1.35               | 1.11                | 1.28                    |
| Output tokens        | 49,188                   | 45,572                  | 52,070             | 41,442              | 49,072                  |
| New input tokens     | 160,735                  | 144,624                 | 151,154            | 130,474             | 205,035                 |
| Cache reads          | 3,552,432                | 4,102,404               | 2,379,018          | 1,696,384           | 1,930,822               |
| Total tokens         | 3,762,355                | 4,292,600               | 2,582,242          | 1,868,300           | 2,184,930               |
| Peak context         | 175,557                  | 166,616                 | 170,872            | 152,758             | 80,935                  |
| Green reruns         | 8/9                      | 9/9                     | 6/6                | 6/6                 | 6/6                     |
| Mutants caught       | 174/174                  | 174/174                 | 116/116            | 116/116             | 115/116                 |
| Titles changed / run | 0                        | 3                       | 0                  | 0                   | 3                       |

In all runs, all tests pass, nothing is left from Jest, Testing Library, nor jsdom, no file has fewer assertions, and the code under test did not change.

Between rounds, vitestify changed (one subagent per project, `--cleanup`, tests of finished projects run by vitestify) and so did the recipes, which `agent` uses too.

- **The agent does not need help to succeed here.** Even `bare` migrated everything, and avoided the traps that recipes warn about.
- **Help saves time.** In round 2, `agent` took half the time of `bare`, and `vitestify` a bit less than `agent`.
- **vitestify does not save tokens nor money at this size.** The mechanical part is cheap for an agent too: it writes a codemod.
- **vitestify halves the peak context**, as subagents only get their project. This should matter for workspaces that do not fit in one context, which this benchmark does not show.
- **vitestify is not safer here.** It changed 3 titles per run (`%p` sorts keys, `%j` does not). In one run, a subagent removed `act` around an update. The next assertion then passed before the component was updated, and `--check` did not see it.

The last two runs of `vitestify` happened before these fixes: snapshots are renamed so that Vitest compares them, and `--check` warns about renamed tests and lost `act` calls.

## Results: Angular

Two runs per arm, one at a time. The last column is vitestify after a fix that these runs led to. Averages:

|                             | `bare`    | `agent`   | `vitestify` | `vitestify`, fixed |
| --------------------------- | --------- | --------- | ----------- | ------------------ |
| Time (min)                  | 10.6      | 7.8       | 5.7         | 4.8                |
| Cost (USD)                  | 1.31      | 1.17      | 1.23        | 1.30               |
| Output tokens               | 52,903    | 47,305    | 47,314      | 52,091             |
| Total tokens                | 2,255,329 | 1,986,242 | 2,044,597   | 1,973,915          |
| Peak context                | 153,075   | 151,398   | 62,122      | 67,559             |
| Green reruns                | 6/6       | 6/6       | 6/6         | 6/6                |
| Mutants caught              | 110/110   | 110/110   | 110/110     | 110/110            |
| Projects that changed zones | 0         | 0         | 0           | 0                  |
| `querySelector` left / run  | 5         | 0.5       | 12.5        | 0.5                |
| Retrying assertions / run   | 122.5     | 90        | 48          | 78                 |

In all runs, the 112 tests are there with the same titles and pass, and nothing is left from Jest, Testing Library, nor jsdom.

- **Same conclusion as React**: all arms are correct, vitestify is faster and has a smaller peak context, and it is not cheaper.
- **vitestify made tests less idiomatic, until it was fixed.** It did not report elements that tests query by hand, and told agents not to look for more. The other arms did better without it.
- **Only 1 run in 8 reported the change detection bug** that a test hides: a `bare` one.
- **Before this workspace existed, vitestify turned zone.js projects into zoneless ones**, and tests were still passing.

## Limits

- Two or three runs per arm: differences of a minute, or of a few cents, mean nothing.
- The workspace is small enough to fit in one context, which is where a tool helps the least.
- The workspace, the recipes, and vitestify come from the same authors. Bugs of vitestify were fixed while making the workspace.
- `agent` benefits from vitestify, as its instructions are the recipes.
- Many things changed at once between rounds, so there is no telling which one helped. Response times of the model can also change.
- Two runs were sharing the machine at the same time, always from different arms.
- Runs share the temporary directory. Transcripts show that no agent read the instructions or the work of another one.
