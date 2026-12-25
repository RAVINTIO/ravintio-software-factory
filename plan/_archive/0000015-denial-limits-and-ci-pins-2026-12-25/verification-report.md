# Verification Report - 0000015-denial-limits-and-ci-pins

## What ran

- PostgreSQL 16 on `127.0.0.1:5433` with trust auth and no password.
- A clean clone of `HEAD` through `clean-clone-test.mjs`, running `pnpm check` with `DATABASE_URL`, `REQUIRE_DATABASE=1`, `REQUIRE_GITLEAKS=1`, and gitleaks on `PATH`.
- A scratch script outside the repository imported the source of application, test-support, and adapters. It used `fakeDependencies` with the real `PostgresSecurityEventStore` on a scratch schema that `migrate` built.
- `psql` ran migrations 0001 to 0009 on a second scratch schema, stored one row, then ran 0010.
- In P2, `sh` ran the gitleaks step of `ci.yml` in a scratch folder with the pinned checksum and with a wrong one.

The script and `psql` dropped their schemas after each run.

## Results

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1 at most 100 stored events for each subject in 60 minutes, and a count of each event over the limit | Script run on PostgreSQL | verified | 150 blocked requests under one entry stored 100 rows with subject `entry:entry-hostile`. `ravintio.security.suppressed_events` counted 50 with kind `blocked-request`. A denial for another actor stored 1 row. The stored URL read `token=[REDACTED]`. With the flood aged 61 minutes, the next event stored |
| Brief AC-2 a listed operator prunes old events, and an age under 90 days gets refused | Script run on PostgreSQL | verified | 89 days gave `invalid-command`. `operator-2` got `denied` with `unregistered-operator`, and `operator-1` as triage got `denied` with `role`. Both stored `denied-security-prune` rows. The operator prune at 90 days gave `pruned` with 101 removed, and 3 rows stayed |
| Brief AC-3 CI checks a pinned gitleaks archive | Install step run in a scratch folder | verified | The pinned SHA-256 printed `OK` and the binary reported `8.30.1`. A wrong value printed `FAILED`, exited 1, and left no binary |
| Brief AC-3 a weekly workflow runs `pnpm mutate` | Not run | not-verifiable | GitHub runs a scheduled or dispatched workflow only from the default branch, so it can run only after the merge. `pnpm check` runs the same `pnpm mutate` in the clean clone. `test-req-039-ci-pins.test.ts` checks the file |
| Migration 0010 on stored rows | `psql` on a scratch schema | verified | A row stored under 0009 kept kind `denied-checkpoint-prune` and a null subject. The index `security_events_subject_occurred_at` existed. An unknown kind failed `security_events_kind_check` |

## Defects found

- None.
