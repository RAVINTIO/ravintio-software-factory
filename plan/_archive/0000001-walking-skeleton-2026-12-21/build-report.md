# Build report - 0000001-walking-skeleton

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 3 | 226 | 0 |
| P1 Plan | 0 | primary | 3 | 204 | 0 |
| P2 Implement | 8 | primary | 18 | 1116 | 0 |
| P3 Validate and Accept | 1 | primary | 6 | 373 | 0 |
| P4 Ship | 0 | primary | 0 | 24 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build Report - 0000001-walking-skeleton

## Parallelism

- Parallel task batches: 0 in every phase, per the build log.
- P2 ran its units in sequence. U2, U3, and U4 depend on each other in order. U5 could have shared batch 2 with U2, but it ran after U4.

## Self-corrections

| Correction | Avoidable |
|------------|-----------|
| The demo spawn test resolved the repo root inside the Stryker sandbox | Yes. A test that spawns a file should resolve it from its own package |
| `pnpm -r` refused the application and test-support link cycle | Yes. The plan could have named the cycle |
| CI actions used floating tags | Yes. U1 should have pinned them as the pack workflow does |
| Six moderate dev advisories under StrykerJS | No. The latest StrykerJS release carries them |

## Improvements by phase

- P0: size the requirements by criterion count first, so a story with four criteria splits before P1.
- P1: list workspace link cycles in the execution plan when test fakes implement ports.
- P2: run U5 in batch 2, as the concurrency plan said.
- P3: pin CI actions and run `pnpm audit` in P2, before P3 finds them.

## Stops and rework

- Stops: none.
- Rework: REQ-004 (test-writer): the spawn path broke inside the mutation sandbox.
- Rework: REQ-001 (U1): `ERR_PNPM_TASK_CYCLE` in `pnpm -r`, fixed with `--no-sort`.
- Rework: REQ-001 (U1): floating CI action tags, fixed with commit pins.

## Inherited failures

Inherited failures: none.

## CI

CI duration: not measured.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 2 (REQ-001) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | inline | 1 | 2 |
| code | primary | 2 | 0 |
| docs | primary | 1 | 0 |
| unclassified | unclassified | 8 | 1 |
