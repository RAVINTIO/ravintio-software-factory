# Verification Report - 0000010-operator-identity-and-cost-limits

## What ran

- PostgreSQL 16 on `127.0.0.1:5433` with trust auth and no password.
- A clean clone of `HEAD` through `clean-clone-test.mjs`, running `pnpm check` with `DATABASE_URL`, `REQUIRE_DATABASE=1`, `REQUIRE_GITLEAKS=1`, and gitleaks on `PATH`.
- A scratch script outside the repository imported the source of application, test-support, and adapters. It wrote operator directory files to a scratch folder and loaded them with `loadOperatorDirectory`.
- The script used `fakeDependencies` with that directory and the real `PostgresWorkerStore`, `PostgresSecurityEventStore`, and `PostgresModelCallStore` on a scratch schema. `migrate` built the schema with migrations 0001 to 0009.

The script dropped its schema and its scratch folder after the run. No request left the machine.

## Results

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1 human-only actions deny an unlisted id, with a security event that names the reason | Script run on PostgreSQL | verified | `operator-1` paused a worker, and the control state read `paused`. `operator-2` with the human role got `denied` for a resume, a prune, and a replay. `security_events` held each with `reason` `unregistered-operator`. A triage role with `operator-1` got `denied` with `reason` `role` |
| Brief AC-2 the loader takes a valid file, refuses a malformed one with each problem, and never writes the file | Script run on scratch files | verified | The valid file answered `true` for `operator-1` and `false` for `operator-2`. Its bytes and modified time matched before and after the load. A file with version 2, a capital letter, and a repeat failed with all three problems. A missing path failed with `ENOENT` |
| Brief AC-3 `callModel` denies a call once spend in the window reaches the limit, and records it | Script run on PostgreSQL | verified | With a 0.01 USD limit, `spentSince` read 0.006 and left out a 5 USD call from 25 hours before. The next call reached the provider. At 0.01 USD the call got `denied` with no new provider request. `model_calls` stored it as `denied`, `spend limit reached`, cost 0. The spend counter counted 1. Migration 0009 created `model_calls_started_at` |
| A spend denial inside `fixFinding` keeps the finding in InProgress | Not run by the script | not-verifiable | The fix path needs a seeded finding, a reproduction journey, and a fake workspace. The script did not build them. The REQ-036 case in `test-req-024-fix-run.test.ts` covers it in the clean-clone run |

## Defects found

- P2 found one: a spend denial inside `fixFinding` moved the finding to Blocked, which is terminal. The fix returns `spend-limited` and keeps InProgress. P3 found none.
