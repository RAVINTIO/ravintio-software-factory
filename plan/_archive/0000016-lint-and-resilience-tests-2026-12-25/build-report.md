# Build report - 0000016-lint-and-resilience-tests

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 4 | 298 | 0 |
| P1 Plan | 0 | primary | 3 | 190 | 0 |
| P2 Implement | 2 | primary | 18 | 1089 | 2 |
| P3 Validate and Accept | 0 | primary | 6 | 372 | 0 |
| P4 Ship | 0 | primary | 0 | 26 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build Report - 0000016-lint-and-resilience-tests

## Parallelism

- The REQ-041 and REQ-043 test-writers ran in batch 1. Each wrote its own test files.
- U1, the lint unit, and U3, the resilience suite, ran in batch 2 with no shared file.
- U5, the docs unit, ran alone after both batches, because it describes their code.
- P3 ran the clean clone in the background while the agent ran the verification script, wrote the reports, and started the docs edit pass.

## Self-corrections

Self-corrections: 11.

- The agent edited the wrong line of `design.md`. Avoidable: match on text, not a line number.
- `baseline-failures.md` first named the previous feature. Avoidable: read the id from `plan/.feature-id`.
- REQ-041 AC-1 asserted no new event, but the fix moves Ready to InProgress. Avoidable: trace the use case before the criterion.
- A commit subject ran to 73 characters. Avoidable: count before the commit.
- The gate-write hook refused `.oxlintrc.json`. Avoidable: list dot files with a `./` prefix in the design.
- An overview edit broke the docs-check word limit. Avoidable: run docs-check after each overview edit.
- The triage resume first resumed a manual claim. Not avoidable at low cost: the REQ-017 test found it.
- The disable-comment search matched its own test file once tracked. Avoidable: exclude the test file from the start.
- A mutant on the Triaging check survived. Not avoidable at low cost: mutation found it.
- Equivalent mutants survived on the failed-kind check. Avoidable: let the type guard take the null case.
- The build log missed the RED marker for U1. Avoidable: run the marker script before the first failing run.

## Improvements by phase

- P1: list dot files in the design with a `./` prefix.
- P2: run the RED marker script in the same command as the first failing test.

## Stops and rework

Stops: none.

- REQ-040 (U1): the disable-comment search matched its own test file.
- REQ-042 (U3): a mutant on the Triaging check survived, so a reject-crash case now pins it.
- REQ-041 (U2): equivalent mutants on the failed-kind check, so `isTransient` now takes a null category.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 1 (REQ-040) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | primary | 2 | 2 |
| docs | primary | 1 | 0 |
| unclassified | unclassified | 2 | 1 |
