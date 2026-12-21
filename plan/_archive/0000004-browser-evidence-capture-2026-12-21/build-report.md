# Build report - 0000004-browser-evidence-capture

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 3 | 196 | 0 |
| P1 Plan | 0 | primary | 3 | 225 | 0 |
| P2 Implement | 0 | primary | 27 | 1625 | 0 |
| P3 Validate and Accept | 0 | primary | 5 | 344 | 0 |
| P4 Ship | 0 | primary | 0 | 15 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build Report - 0000004-browser-evidence-capture

## Parallelism

- Parallel task batches: 0 in every phase, per the build log.
- U4, the living docs unit, ran inline while the REQ-013 refactor subagent ran. They wrote to separate files.
- U1 to U3 ran in sequence, as the concurrency plan set.

## Self-corrections

| Correction | Avoidable |
|------------|-----------|
| The URL rule missed fragment pairs and path tokens | Yes. The design table can list every URL part from the start |
| `recordObservation` accepted unparseable timestamps | Yes. The interface spec can name the timestamp check |
| The REQ-013 AC-3 test chose a WebKit second run and read an advancing clock | Yes. The test plan can fix the catalogue browsers and the clock reads |
| `FileEvidenceStore` wrote in place, against ADR-0013 | Yes. The implementer brief can quote the ADR write rule |

## Improvements by phase

- P1: write the full port and type spec into the requirement files, not only into a scratch brief.
- P2: give each implementer brief the ADR rules that the code must meet.
- P3: none.

## Stops and rework

- Stops: none.
- Rework: REQ-013 (test-writer): AC-3 picked a WebKit second run and two checks read an advancing clock.
- Rework: REQ-012 (implementer): `FileEvidenceStore` wrote in place, so a cut-off write could keep a partial file.

## Inherited failures

Inherited failures: none.

## CI

CI duration: not measured.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 1 (REQ-012) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| docs | inline | 1 | 0 |
| unclassified | unclassified | 9 | 2 |
