# Verification Report - 0000003-coverage-catalogue

## What ran

- PostgreSQL 16.15 on `127.0.0.1:5433` with trust auth and no password.
- A clean clone of `HEAD` through `clean-clone-test.mjs`, running `pnpm install --frozen-lockfile && pnpm audit && pnpm check` with `DATABASE_URL` and `REQUIRE_DATABASE=1`.
- `pnpm catalogue:check` on the example catalogue and on a copy with three faults.
- A scratch script in `src/adapters/` that parsed the example, checked four URLs, and called `selectNextCoverage` three times on a `p3cov` schema. The agent read the rows back with `psql`.

The agent dropped the `p3cov` schema and deleted the script after the run.

## Results

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-008 AC-1 a valid catalogue parses | `pnpm catalogue:check` on the example | verified | `ok: catalogue version 1 with 3 entries`, exit 0 |
| REQ-008 AC-2 the parser lists every error | `pnpm catalogue:check` on the broken copy | verified | Three lines: `invalid-host: entries[0].allowedHosts[0]`, `duplicate-id: entries[1].id`, `invalid-date: entries[2].reviewBy`. Exit 1 |
| REQ-008 AC-3 only listed HTTPS hosts pass | Script call to `isHostAllowed` | verified | The HTTPS URL on the host gives true. HTTP, user info, and a look-alike suffix give false |
| REQ-009 AC-1 the highest score wins | Script call | verified | The first call picks `checkout-guest`, score 258, with `neverRun` true. 258 is 90 priority points plus 168 |
| REQ-009 AC-2 staleness rotates combinations | Script call one hour later | verified | The second call picks `checkout-guest` on `webkit`, a combination with no past run |
| REQ-009 AC-3 stale reviews never run | Script call in 2028 | verified | Every entry has passed its review date, and the result is `none` |
| REQ-010 AC-1 the store keeps the selection | `psql` | verified | `coverage_selections` holds the row with catalogue version 1 and correlation id `p3` |
| REQ-010 AC-2 the next call rotates | Script call with a new store object | verified | The second row names another browser. The `none` call added no row |
| REQ-010 AC-3 stores agree | Clean-clone suite | verified | 14 files and 744 tests pass. The contract runs against both stores |
| Selection speed | Clean-clone suite | verified | The 4,500-combination test passes under 20 ms |
