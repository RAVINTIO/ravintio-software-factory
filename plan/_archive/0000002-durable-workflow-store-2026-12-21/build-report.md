# Build report - 0000002-durable-workflow-store

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 2 | 158 | 0 |
| P1 Plan | 0 | primary | 2 | 139 | 0 |
| P2 Implement | 0 | primary | 15 | 910 | 0 |
| P3 Validate and Accept | 0 | primary | 4 | 241 | 0 |
| P4 Ship | 0 | primary | 0 | 18 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build Report - 0000002-durable-workflow-store

## Parallelism

- Parallel task batches: 0 in every phase, per the build log.
- P2 ran its units in sequence. U1, U2, and U3 depend on each other in order. U4 could have shared batch 3 with U3, but it ran after U3.

## Self-corrections

| Correction | Avoidable |
|------------|-----------|
| Local PostgreSQL stopped when the scratchpad lost its permissions | Yes. A database data dir belongs outside the session scratchpad from the start |

## Improvements by phase

- P1: name the local database location in the execution plan when a unit needs a service.
- P2: run the living docs unit beside the adapter unit, as the concurrency plan allows.
- P3: print the measured p95 commit time in the test output, so the evidence can cite a number.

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
