# Results: Angular

3 projects, 24 test files, 112 tests: zone.js and zoneless, `OnPush` and `Eager`, `fakeAsync`, router, forms, directives. Averages:

|                            | `bare` (2) | `agent` (2) | `vitestify` (2) | `vitestify`, fixed (2) | Round 3 `vitestify` (1) |
| -------------------------- | ---------- | ----------- | --------------- | ---------------------- | ----------------------- |
| Time (min)                 | 10.6       | 7.8         | 5.7             | 4.8                    | 10.1                    |
| Cost (USD)                 | 1.31       | 1.17        | 1.23            | 1.30                   | 1.21                    |
| Output tokens              | 52,903     | 47,305      | 47,314          | 52,091                 | 44,200                  |
| Total tokens               | 2,255,329  | 1,986,242   | 2,044,597       | 1,973,915              | 2,146,801               |
| Peak context               | 153,075    | 151,398     | 62,122          | 67,559                 | 143,469                 |
| Green reruns               | 6/6        | 6/6         | 6/6             | 6/6                    | 3/3                     |
| Injected bugs              | 110/110    | 110/110     | 110/110         | 110/110                | 54/55                   |
| `querySelector` left / run | 5          | 0.5         | 12.5            | 0.5                    | 0                       |
| Retrying assertions / run  | 122.5      | 90          | 48              | 78                     | 101                     |

- **Fixed**: vitestify did not report `querySelector`, and told agents not to look for more.
- **Round 3**: a shorter handoff that does not mention subagents. The agent did not use any. About 2 of the 10 minutes are extra reruns that it decided to do.
- No run changed between zone.js and zoneless. vitestify itself did, with tests still passing, before this workspace existed.
- One component has a real change detection bug that its test hides. Only 1 run in 9 reported it: a `bare` one.
