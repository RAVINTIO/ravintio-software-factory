# Build Report - 0000015-denial-limits-and-ci-pins

## Parallelism

- The REQ-037 and REQ-038 test-writers ran in parallel. Each wrote only its own new test files.
- The agent wrote U3, the CI unit, in its own context beside the two test-writers.
- U1 and U2 ran one after the other, because both edit `ports.ts`, `telemetry.ts`, both stores, and migration 0010.
- U4, the living docs unit, ran beside the application mutation run.
- P3 ran the clean clone in the background while the agent ran the verification script, wrote the security report, and ran the docs edit pass.

## Self-corrections

Self-corrections: 6.

- The agent passed the wrong phase number to `build-log-phase.mjs next` at the P0 close. Avoidable: `next {n}` closes phase n.
- `pruneSecurityEvents` moved to `security-retention.ts` to avoid an import cycle. Avoidable: P1 should trace imports for a new file.
- Two mutants that dropped telemetry attributes survived. Avoidable: the test-writer brief should name the attributes.
- The design called any blank field invalid, unlike the requirement. Avoidable: copy the field list into the design.
- The docs edit pass fixed four claims. Not avoidable at low cost: a fresh reader found them.
- A commit subject ran to 73 characters. Avoidable: count before the commit.

## Improvements by phase

- P1: list the imports of each new file, so a cycle shows before P2.
- P2: name the telemetry attributes in each test-writer brief.

## Stops and rework

Stops: none. Rework: none.

## Inherited failures

Inherited failures: none.
