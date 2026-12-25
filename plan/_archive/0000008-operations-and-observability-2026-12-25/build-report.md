# Build report - 0000008-operations-and-observability

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 5 | 309 | 0 |
| P1 Plan | 0 | primary | 5 | 302 | 0 |
| P2 Implement | 13 | primary | 16 | 1006 | 3 |
| P3 Validate and Accept | 1 | primary | 4 | 259 | 0 |
| P4 Ship | 0 | primary | 0 | 20 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build Report - 0000008-operations-and-observability

## Parallelism

- Batch 1 ran the REQ-026 and REQ-028 test-writers in one parallel message.
- The REQ-027 and REQ-029 test-writers started while the REQ-028 implementer ran. Each wrote only its own new test files. The build log records the departure from the batch plan.
- The observability package and its locked dependencies landed while U2 ran.
- The REQ-029 implementer ran in parallel with the REQ-027 test-writer.
- The REQ-027 and REQ-028 refactor ran in parallel with the domain mutation run and then with U5, the living docs unit.
- P3 ran the clean clone in the background while the agent ran the verification script, wrote the security report, and ran the docs edit pass.

## Self-corrections

Self-corrections: 5.

- PostgreSQL was down at the first baseline start, so the baseline ran again. Avoidable: a `pg_isready` check before the baseline would have caught it.
- npm marks `@opentelemetry/sdk-trace-base` deprecated, and its peer range excludes api 1.10.0. The plan moved to `@opentelemetry/sdk-trace` 3.2.0. Avoidable in P0: the discovery read versions but not deprecation flags or peer ranges.
- REQ-029 named a `BasicTracerProvider` and a manual reader, which SDK 3.2.0 lacks. Avoidable: a check of the package exports in P1.
- No test covered the worker step and control signals until the refactor pass. The REQ-028 test-writer skipped them by instruction, because REQ-027 did not exist yet. Avoidable: the REQ-027 test-writer brief should have carried those signals.
- ADR-0024 claimed that no checkpoint stores a credential, wider than the code holds. Not avoidable before P3: the security review found the gap.

## Improvements by phase

- P0: check deprecation flags and peer ranges with `npm view` for each new package.
- P1: read a new package's exports before a requirement names its classes.
- P2: when a requirement's signals depend on a later unit, hand them to that unit's test-writer.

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
| code | primary | 2 | 0 |
| unclassified | unclassified | 11 | 0 |
