# Changelog (0000010-operator-identity-and-cost-limits, 25 DEC 2026)

**Feature:** Operator identity and cost limits
**Version:** 0.10.0
**PR:** [#10](https://github.com/ravintio/ravintio-software-factory/pull/10). The north-star skill sets the link in its post-merge commit.

## What changed

- `src/domain`: `parseOperatorDirectory` checks a versioned JSON list of operator ids and lists every problem.
- `src/domain`: `checkSpendLimit` and `decideSpend` hold the spend limit rule.
- `src/application`: an `OperatorDirectory` port. `controlWorker`, `replayCheckpoint`, and `pruneCheckpoints` deny a human actor id that the directory does not list.
- `src/application`: denied worker control and prune events carry `reason: "role"` or `reason: "unregistered-operator"`.
- `src/application`: `ModelGatewayConfig` requires a `spendLimit`. `callModel` records a `denied` call with reason `spend limit reached` once spend in the window reaches the limit, and never reaches the provider.
- `src/application`: `fixFinding` returns `spend-limited` for a spend denial and keeps the finding in InProgress.
- `src/test-support`: `InMemoryOperatorDirectory`, `spentSince` on the in-memory model call store, and `modelCallSpendContract`.
- `src/adapters`: `loadOperatorDirectory`, `PostgresModelCallStore.spentSince`, and migration 0009 with one additive index.
- ADR-0030 and ADR-0031.

## Why

The north star asks for narrow, technically enforced authority and for cost controls. A role claim alone let any caller control workers. Model calls recorded a cost estimate, but nothing stopped them.

## Deviations

- Roadmap row 10 split. The denial rate limit, event retention, the Go pin, and the mutation campaign moved to the new row 11. ESLint and resilience tests moved to the new row 12. The old rows 11 to 14 became rows 13 to 16.
- `fixFinding` gained the `spend-limited` outcome. A block would have stranded the finding in a terminal state.
- Row 15 runbooks gain the owner and mode of the operator directory file.

## Validation results

- 1,612 tests pass in a clean clone with PostgreSQL 16, Chromium, and gitleaks. Mutation scores: domain 96.62 (break 90), application 94.67 (break 80).
- `pnpm secrets`: no leaks. `pnpm audit`: 0 known vulnerabilities.
- All 3 brief criteria verified by execution on PostgreSQL and real directory files.
- Security review: no open critical or high finding. Overall risk is low.

## Skipped phases

None
