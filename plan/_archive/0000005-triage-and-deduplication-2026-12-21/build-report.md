# Build report - 0000005-triage-and-deduplication

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 4 | 277 | 0 |
| P1 Plan | 0 | primary | 2 | 150 | 0 |
| P2 Implement | 0 | primary | 25 | 1533 | 0 |
| P3 Validate and Accept | 0 | primary | 4 | 255 | 0 |
| P4 Ship | 0 | primary | 0 | 22 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build Report - 0000005-triage-and-deduplication

## Parallelism

- The build log names four parallel pairs of subagents:
  - The REQ-016 test-writer with the REQ-014 refactor.
  - The REQ-017 test-writer with the REQ-015 refactor.
  - The REQ-017 implementer with the REQ-015 refactor.
  - The REQ-017 refactor with the component docs.
- U5, the living docs unit, ran inline while the REQ-017 subagents ran. They wrote to separate files.
- P3 ran the clean-clone suite in the background while the agent ran the verification script and wrote the security report.

## Self-corrections

| Correction | Avoidable |
|------------|-----------|
| Two indexed reads in the REQ-014 test failed the strict type check | Yes. The test-writer brief can name `noUncheckedIndexedAccess` |
| One REQ-017 assertion read the ticking clock after the run | Yes. The test-writer brief can say that the fake clock advances on each read |

## Improvements by phase

- P1: state the concurrency rule for each store port in the requirement. The advisory lock in `register` came up only when the race test failed.
- P2: give each test-writer brief the strict compiler flags and the fake clock behaviour.
- P3: none.

## Stops and rework

- Stops: none.
- Rework: REQ-014 (test-writer): two indexed reads failed the strict type check.
- Rework: REQ-017 (test-writer): one assertion read the ticking clock after the run.

## Inherited failures

Inherited failures: none.

## CI

CI duration: not measured.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 1 (REQ-014) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| docs | inline | 1 | 0 |
| unclassified | unclassified | 12 | 2 |
