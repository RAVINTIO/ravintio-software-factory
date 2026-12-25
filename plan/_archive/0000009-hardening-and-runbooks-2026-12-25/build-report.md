# Build report - 0000009-hardening-and-runbooks

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 8 | 486 | 0 |
| P1 Plan | 0 | primary | 3 | 183 | 0 |
| P2 Implement | 7 | primary | 11 | 669 | 4 |
| P3 Validate and Accept | 1 | primary | 4 | 285 | 0 |
| P4 Ship | 0 | primary | 0 | 23 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build Report - 0000009-hardening-and-runbooks

## Parallelism

- Batch 1 ran the REQ-030 and REQ-033 test-writers in parallel. The REQ-031 and REQ-032 test-writers also ran in that window. Each wrote only its own new test files.
- The REQ-031 implementer and the REQ-032 implementer ran one after the other, because both edit `ports.ts` and the application index.
- The domain mutation run ran beside the README and registry edits.
- U5, the living docs unit, ran beside the application mutation run.
- P3 ran the clean clone in the background while the agent ran the verification script, wrote the security report, and ran the docs edit pass.

## Self-corrections

Self-corrections: 5.

- The gate-write hook refused `.gitleaks.toml`, because a bare dotfile entry does not match its file pattern. Avoidable: the design should list a root dotfile as `./{name}`.
- Component docs deferred six items to row 9 that the roadmap row never named. Avoidable: a P0 grep for `row {n}` in component docs.
- The first verification prune removed nothing, because the script aged rows by the real clock, not the fixed test clock. Avoidable: read the clock that `fakeDependencies` uses.
- The security event contract built an event with an invalid rejection reason. Avoidable: the test-writer should type-check its fixtures.
- The README claimed that each security event lands in PostgreSQL. Not avoidable before P3: the docs edit pass found the gap.

## Improvements by phase

- P0: grep the component docs for deferrals to the current row before sizing it.
- P2: run `tsc` on each new test file before RED, so fixture type errors surface early.

## Stops and rework

Stops: none. Rework: none.

## Inherited failures

Inherited failures: none.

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
| code | inline | 1 | 0 |
| code | primary | 4 | 0 |
| unclassified | unclassified | 4 | 0 |
