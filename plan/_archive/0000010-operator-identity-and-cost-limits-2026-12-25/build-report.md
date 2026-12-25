# Build report - 0000010-operator-identity-and-cost-limits

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 3 | 236 | 0 |
| P1 Plan | 0 | primary | 3 | 186 | 0 |
| P2 Implement | 6 | primary | 12 | 758 | 3 |
| P3 Validate and Accept | 2 | primary | 4 | 296 | 0 |
| P4 Ship | 0 | primary | 0 | 12 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build Report - 0000010-operator-identity-and-cost-limits

## Parallelism

- The REQ-034, REQ-035, and REQ-036 test-writers ran in parallel. Each wrote only its own new test files.
- U2 (REQ-035) and U3 (REQ-036) implementers ran in parallel, with no shared files.
- U4, the living docs unit, ran beside the domain and application mutation runs.
- P3 ran the clean clone in the background while the agent ran the verification script, wrote the security report, and ran the docs edit pass.

## Self-corrections

Self-corrections: 6.

- The agent wrote the requirement files before the story map. Avoidable: the plan skill sets the story map first.
- The REQ-034 prune case needed a second old checkpoint, because retention keeps a replayed one. Avoidable: read the retention rule before writing the fixture.
- A spend denial inside `fixFinding` moved the finding to Blocked, which is terminal. Avoidable: P1 should trace each caller of a changed outcome.
- The design said `isOperator` returns a boolean. It resolves to one. Avoidable: copy port signatures from the code.
- ADR-0031 cited ADR-0019 for the model call record. ADR-0020 holds that decision. Avoidable: check each ADR citation against the index.
- The verification script first imported the fix prompt from application. Not avoidable at low cost: the first run named the gap.

## Improvements by phase

- P1: list each caller of a use case whose outcomes change, and name its new branch in the requirement.
- P2: dispatch the living docs unit earlier, since it found the fix path gap.

## Stops and rework

Stops: none.

- Rework: REQ-034 (U1): the prune fixture needed a second old checkpoint.
- Rework: REQ-036 (U3): a spend denial blocked the fix. `fixFinding` now returns `spend-limited`.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 1 (REQ-034) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | primary | 4 | 1 |
| unclassified | unclassified | 4 | 1 |
