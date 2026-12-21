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
