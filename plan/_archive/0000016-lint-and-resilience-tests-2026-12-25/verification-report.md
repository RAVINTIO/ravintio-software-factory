# Verification Report - 0000016-lint-and-resilience-tests

## What ran

- `pnpm lint` in the repository, timed with `date`.
- oxlint with the repository config on a scratch folder outside the repository. The folder held a `tsconfig.json` and a file with a floating promise.
- PostgreSQL 16 on `127.0.0.1:5433` with trust auth and no password.
- A scratch script outside the repository imported the source of application, test-support, adapters, and domain. It used `fakeDependencies` with the real PostgreSQL stores for findings, leases, model calls, signals, observations, triage, and workers. `migrate` built a scratch schema, and the script dropped it at the end.
- A clean clone of `HEAD` through `clean-clone-test.mjs`, running `pnpm check` with `DATABASE_URL`, `REQUIRE_DATABASE=1`, `REQUIRE_GITLEAKS=1`, and gitleaks on `PATH`.

## Results

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1 `pnpm check` runs the lint, and the lint passes `src` with type-aware rules | `pnpm lint`, the scratch file, and the clean clone | verified | `pnpm lint` exited 0 in 0.73 seconds. The scratch file exited 1 with `no-floating-promises`. The clean clone log shows the lint between the secret scan and the typecheck |
| Brief AC-2 a transient failure keeps the fix in progress and frees the lease | Script run on PostgreSQL | verified | A `timeout` gave `model-unavailable`. The `findings` row read InProgress, `work_leases` held 0 rows, and `model_calls` held one `failed` row with `timeout`. The next run gave `pr-open` with 0 Blocked events |
| Brief AC-2 an auth failure still blocks | Script run on PostgreSQL | verified | An `auth` failure gave `blocked` with `model-failed`, and the row read Blocked |
| Brief AC-3 the suites run in `pnpm test` | Clean clone | verified | The clean clone ran `test-req-042-worker-resilience.test.ts` and `test-req-043-worker-security.test.ts` with the other 69 files |
| REQ-042 deviation: triage resumes its own claim | Script run on PostgreSQL | verified | A fault on `triage.record` threw `test-crash` and left the row in Triaging. The replay gave `ran` with `triaged` and `deferred`, 1 decision row, and 1 claim event |
| REQ-043 deviation: a route credential after a space | Script run | verified | `redactText` gave `GET /checkout?session=[REDACTED] failed` with 1 redaction, and `hasCredential` gave true |

## Defects found

- The REQ-042 suite found that a crash after the triage claim left a finding stuck in Triaging. ADR-0038 records the fix.
- The REQ-043 suite found that `redactText` kept a route credential that follows white space. `redaction.ts` now redacts it.
