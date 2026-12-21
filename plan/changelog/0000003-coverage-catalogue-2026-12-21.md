# Changelog (0000003-coverage-catalogue, 21 DEC 2026)

**Feature:** Coverage catalogue
**Version:** 0.3.0
**PR:** [#3](https://github.com/ravintio/ravintio-software-factory/pull/3). The north-star skill sets the link in its post-merge commit.

## What changed

- `src/domain`: `parseCatalogue` checks a versioned JSON catalogue and lists every error by path and code.
- `src/domain`: `isHostAllowed` accepts only HTTPS URLs on a listed host with no user info.
- `src/domain`: `selectCoverage` scores each entry, viewport, and browser by priority and staleness, and returns a rationale.
- `src/application`: `selectNextCoverage`, the `CoverageSelectionStore` port, and `pnpm catalogue:check {file}`.
- `src/test-support`: `InMemoryCoverageSelectionStore`, a selection store contract, and an example catalogue.
- `src/adapters`: `PostgresCoverageSelectionStore` and migration 0002, which adds one table and one index.
- ADR-0009 to ADR-0011 and migration M-003.

## Why

Discovery must test approved journeys on approved hosts and explain each choice. Browser evidence capture in row 4 builds on this catalogue and its host check.

## Deviations

- The agent wrote the `catalogue:check` command test inline.
- Tests read the example catalogue through test-support, so the mutation sandbox finds it. The domain gains a dev dependency on test-support.
- The stored rationale uses the domain `SelectionRationale` type. One contract read casts through `unknown`.

## Validation results

- 744 tests pass in a clean clone with PostgreSQL 16. Mutation scores: domain 94.50 (break 90), application 87.00 (break 80).
- `pnpm audit`: 0 known vulnerabilities.
- All 10 checks verified by execution.
- Security review: no open critical or high finding.

## Skipped phases

None
