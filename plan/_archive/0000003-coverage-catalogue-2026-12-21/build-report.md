# Build report - 0000003-coverage-catalogue

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 2 | 137 | 0 |
| P1 Plan | 0 | primary | 2 | 123 | 0 |
| P2 Implement | 0 | primary | 22 | 1371 | 0 |
| P3 Validate and Accept | 0 | primary | 4 | 285 | 0 |
| P4 Ship | 0 | primary | 0 | 12 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build Report - 0000003-coverage-catalogue

## Parallelism

- Parallel task batches: 0 in every phase, per the build log.
- The REQ-010 test-writer ran while the REQ-009 refactor ran. They wrote to separate components.
- U4 could have shared batch 3 with U3, but it ran after U3.

## Self-corrections

| Correction | Avoidable |
|------------|-----------|
| The REQ-008 tests read the fixture by a relative path outside the mutation sandbox | Yes. A shared fixture belongs behind a test-support export from the start |

## Improvements by phase

- P1: name each shared fixture and the package that exports it in the execution plan.
- P2: ask the test-writer for command tests as well as library tests, so none needs an inline addition.
- P3: none.

## Stops and rework

- Stops: none.
- Rework: REQ-008 (test-writer): the fixture path left the mutation sandbox.

## Inherited failures

Inherited failures: none.

## CI

CI duration: not measured.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 1 (REQ-008) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| docs | inline | 1 | 0 |
| unclassified | unclassified | 9 | 1 |
