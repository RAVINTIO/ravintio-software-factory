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
