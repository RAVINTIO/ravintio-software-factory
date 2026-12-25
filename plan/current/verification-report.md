# Verification Report - 0000009-hardening-and-runbooks

## What ran

- PostgreSQL 16 on `127.0.0.1:5433` with trust auth and no password.
- A clean clone of `HEAD` through `clean-clone-test.mjs`, running `pnpm check` with `DATABASE_URL`, `REQUIRE_DATABASE=1`, `REQUIRE_GITLEAKS=1`, and gitleaks v8.30.1 on `PATH`.
- A scratch script outside the repository imported the source of application, test-support, and adapters. It used `fakeDependencies` with the real `PostgresWorkerStore` and `PostgresSecurityEventStore` on a scratch schema that `migrate` built with migrations 0001 to 0008.
- gitleaks with the repository `.gitleaks.toml` against a scratch git repository that held a random `api_key` value.

The script dropped its schema, and the scratch repository went after the run. No request left the machine.

## Results

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1 the secret scan fails on a planted key, passes on the repository, and runs in the check and CI | gitleaks runs, and the clean-clone suite | verified | The scratch repository gave `leaks found: 1` and exit 1. `pnpm secrets` on the repository gave `no leaks found`. The clean clone ran the scan as the first step of `pnpm check`. CI runs it on the PR head in P4 |
| Brief AC-2 the gate refuses a step with a credential | Script run on PostgreSQL | verified | A discovery step with the route `/checkout?token=...` and a fix step with a bearer value in its check command each gave `invalid-command` with `the step command holds a credential`. The worker had 0 checkpoints |
| Brief AC-3 pruning removes old checkpoints for a human, keeps replay chains, and denies other roles | Script run on PostgreSQL | verified | A triage role got `denied`. A zero gave `invalid-command`. A human prune with 30 days removed 1 old checkpoint. It kept an old original and its old replay, because a new replay named the replay. It kept the new checkpoint |
| Brief AC-4 security events land in PostgreSQL with no credential | Script run on PostgreSQL | verified | `security_events` held the `denied-checkpoint-prune` and `blocked-request` rows. `recent(5)` read them newest first. The stored URL read `token=[REDACTED]&page=2`. An insert with an unknown kind failed with check violation 23514 |
| Secrets stay out of records | A text scan of the checkpoint, security event, and control event tables | verified | No row held any of the three planted values |

No criterion is `not-verifiable`.

## Defects found

None in P3.
