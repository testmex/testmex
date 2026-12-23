# Results: React

8 projects, 47 test files, 217 tests. Averages:

|                  | Round 1 `agent` (3 runs) | `vitestify` (3) | Round 2 `bare` (2) | `agent` (2) | `vitestify` (2) | Round 3 `vitestify` (1) |
| ---------------- | ------------------------ | --------------- | ------------------ | ----------- | --------------- | ----------------------- |
| Time (min)       | 10.5                     | 14.5            | 12.3               | 6.3         | 5.0             | 6.2                     |
| Cost (USD)       | 1.49                     | 1.44            | 1.35               | 1.11        | 1.28            | 1.06                    |
| Output tokens    | 49,188                   | 45,572          | 52,070             | 41,442      | 49,072          | 39,087                  |
| New input tokens | 160,735                  | 144,624         | 151,154            | 130,474     | 205,035         | 116,577                 |
| Total tokens     | 3,762,355                | 4,292,600       | 2,582,242          | 1,868,300   | 2,184,930       | 2,162,307               |
| Peak context     | 175,557                  | 166,616         | 170,872            | 152,758     | 80,935          | 138,035                 |
| Green reruns     | 8/9                      | 9/9             | 6/6                | 6/6         | 6/6             | 3/3                     |
| Injected bugs    | 174/174                  | 174/174         | 116/116            | 116/116     | 115/116         | 58/58                   |

What changed in vitestify:

- **Round 2**: one subagent per project, `--cleanup`, and it runs the tests of finished projects itself. Recipes improved for `agent` too.
- **Round 3**: a shorter handoff that does not mention subagents. The agent did not use any.

What we learned:

- vitestify does not save money at this size: agents write codemods for the mechanical part.
- Subagents halve the peak context, but each one loads its own: they need more new input tokens.
