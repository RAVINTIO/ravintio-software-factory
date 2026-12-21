# Verification Report - 0000002-durable-workflow-store

## What ran

- PostgreSQL 16.15 from the Ubuntu packages, started as the `postgres` user on `127.0.0.1:5433` with trust auth and no password.
- A clean clone of `HEAD` through `clean-clone-test.mjs`, running `pnpm install --frozen-lockfile && pnpm audit && pnpm check` with `DATABASE_URL` and `REQUIRE_DATABASE=1`.
- A scratch script in `src/adapters/` that migrated a `p3verify` schema twice, then drove the application use cases on the PostgreSQL stores. The agent read the rows back with `psql`.
- A Node call to `decideLease` with a blank holder and three invalid ttl values.
- `vitest run src/adapters` with `REQUIRE_DATABASE=1` and no `DATABASE_URL`.

The agent dropped the `p3verify` schema and deleted the script after the run.

## Results

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-005 AC-1 free and expired leases go to the requester | Script call through `acquireLease` | verified | Holder B gets `acquired` 61 seconds after A took a 60-second lease |
| REQ-005 AC-2 a live lease stays with its holder | Script call | verified | Holder B gets `held` while A's lease is live |
| REQ-005 AC-3 invalid requests fail with a named reason | Node call to `decideLease` | verified | A blank holder gives `missing-holder`. A ttl of 0, 3601, or 1.5 gives `invalid-ttl` |
| REQ-006 AC-1 acquire and renew | Script call | verified | A gets `acquired`. The lease row holds A's token |
| REQ-006 AC-2 another holder waits until expiry | Script call | verified | B gets `held`, then `acquired` after the expiry |
| REQ-006 AC-3 release needs the token | Script call and `psql` | verified | A wrong token gives `not-holder`. The right token gives `released`, and `work_leases` holds 0 rows |
| REQ-007 AC-1 contract suites pass on both stores | Clean-clone suite | verified | 8 files and 581 tests pass. The in-memory and PostgreSQL contract suites both run |
| REQ-007 AC-2 one winner under concurrency | Clean-clone suite and script call | verified | The 10-way race test passes. In the script, a second transition at version 1 gives `version-conflict`, and the finding stays at version 2 |
| REQ-007 AC-3 migrations repeat safely and commits stay fast | Script call, `psql`, and suite | verified | Two `migrate` calls exit cleanly. `schema_migrations` holds 1 row. The p95 test passes under 50 ms |
| REQ-007 guard without a database | CLI | verified | With `REQUIRE_DATABASE=1` and no `DATABASE_URL`, the guard test fails and 19 tests skip |
| CI database service | not run here | not-verifiable | The `ci` workflow runs only on a pull request. P4 waits for its green run |
