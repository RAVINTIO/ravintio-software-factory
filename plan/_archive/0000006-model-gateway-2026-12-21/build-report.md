# Build report - 0000006-model-gateway

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 5 | 347 | 0 |
| P1 Plan | 0 | primary | 4 | 275 | 0 |
| P2 Implement | 0 | primary | 10 | 652 | 0 |
| P3 Validate and Accept | 0 | primary | 5 | 340 | 0 |
| P4 Ship | 0 | primary | 0 | 18 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build Report - 0000006-model-gateway

## Parallelism

- The build log names three parallel batches of subagents:
  - The REQ-018 and REQ-019 test-writers.
  - The REQ-020 test-writer with the REQ-018 and REQ-019 implementer.
  - The REQ-020 implementer, the REQ-018 refactor, and the REQ-021 test-writer.
- The REQ-021 implementer ran with the REQ-018 refactor.
- U5, the living docs unit, ran inline while the subagents ran. They wrote to separate files.
- One implementer built REQ-018 and REQ-019 in turn, because both write the domain index.
- P3 ran the docs edit pass in the background while the agent wrote the security report.

## Self-corrections

Self-corrections: 0. No unit needed a rework.

## Improvements by phase

- P1: name the provider fake's method in the requirement. The test-writer chose `queue`, and the implementer had to match it.
- P2: write component doc edits in one tool call per file. One scripted edit split a paragraph, and the docs edit pass caught it.
- P3: none.

## Stops and rework

- Stops: none.
- Rework: none.

## Inherited failures

Inherited failures: none.

## CI

CI duration: not measured.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 0 | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| docs | inline | 1 | 0 |
| unclassified | unclassified | 9 | 0 |
