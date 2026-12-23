# ADR 007: Hand over non-deterministic migrations to agents

- **Status:** Proposed
- **Date:** 2026-12-23
- **Related issues:** #19, #21

## Context

- Some migrations can't be rewritten reliably (tests that fail once on Vitest, browser mode), but they can be detected reliably.
- Agents that explore the workspace by themselves are slow, and nothing tells whether they dropped, skipped, or weakened tests.

## Decision

- Vitestify never calls a model. `--report` migrates what is deterministic, then writes a **handoff** in `.vitestify`: per project, the files, the lines, the recipe, and the failed attempt of rolled back tests.
- The handoff is **Markdown, made of small files that link to each other**: an agent only opens what it needs, and nothing is said twice. JSON is only for what vitestify reads again (`.vitestify/data`).
- The handoff says **what to do, not how to organize the work**: using subagents is up to the agent.
- `defineAgentTransform` is a **heuristic and a recipe**, without any rewrite. The same heuristic is the scope of the work and its done-check.
- `--check` compares the workspace to a **baseline** recorded with Jest before the migration: tests come from the JSON reports of the runners, assertion counts come from the AST.
- The **agent runs the tests** of the projects it changed. Vitestify runs the others. `--check` only reads the reports, and refuses those that are older than the files.
- Agent transforms are **opt-in per group** (`--with browser-mode`).
- `--cleanup` removes Jest, only once `--check` passes.
- `--report` **stops when dependencies can't be installed**, before migrating tests that it could not verify. `vitestify` without option still continues.

## Consequences

### Positive

- Works with any agent, and can be resumed: a second `--report` only lists what remains.
- Instructions are short as each project only gets the recipes it needs.

### Negative / accepted risks

- Recording the baseline runs all Jest tests once more.
- Assertions are counted, not compared. Changes in the code under test and unhandled errors are not detected.
- Titles of parameterized tests are not formatted the same way by both runners. They are paired with a pattern, so a renamed case can go unnoticed.
