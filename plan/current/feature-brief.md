---
title: "Feature Brief - coverage-catalogue"
summary: "A versioned coverage catalogue, an allowed-host check, and a recorded selection with its rationale."
status: "approved"
version: "0.3.0"
---
# Feature Brief - coverage-catalogue

**Feature ID:** 0000003-coverage-catalogue

## Business Goal

Discovery must test approved journeys on approved hosts, and it must explain each choice. This row adds a versioned catalogue of coverage entries, a host check that later browser workers call, and a selection rule that stores its rationale.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Catalogue validation | As a coverage owner, I write the catalogue as one JSON file and get every error at once, so that only approved entries reach discovery | must-have | 1 |
| Selection policy | As a discovery owner, I rely on a pure scoring rule, so that high-priority and stale entries run first and each choice has a rationale | must-have | 1 |
| Selection record | As an operator, I see each selection with its catalogue version and rationale in PostgreSQL, so that rotation survives a restart | must-have | 1 |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| domain | component-pack | existing | Adds `parseCatalogue`, `isHostAllowed`, and `selectCoverage` |
| application | component-pack | existing | Adds the `CoverageSelectionStore` port, `selectNextCoverage`, and the `catalogue:check` command |
| test-support | component-pack | existing | Adds `InMemoryCoverageSelectionStore`, a contract suite, and an example catalogue |
| adapters | component-pack | existing | Adds `PostgresCoverageSelectionStore` and migration 0002 |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| coverage_selections | application | adapters implements the port |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 7 |
| Runtime | Node.js 26 LTS |
| Database | PostgreSQL 19 in CI, 16 or later supported |
| Validation | hand-written domain parser, no schema library |
| Testing | Vitest 5, StrykerJS 10 |
| Build target | local |

## Scope Boundaries

### In Scope
- `parseCatalogue` with every error listed by path and code.
- `isHostAllowed` with exact hostnames over HTTPS.
- `selectCoverage` over entry, viewport, and browser combinations.
- `selectNextCoverage`, the selection port, the in-memory and PostgreSQL stores, and a contract suite.
- `pnpm catalogue:check {file}` and an example catalogue.

### Out of Scope
- Running a browser against a selected entry.
- Random exploration.

### Deferred
- Browser runs and evidence capture: row 4. Until then a selection has no run attached.
- Traffic-informed weights: brief stage 6.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Selection speed | under 20 ms for 500 entries with 9 combinations each | Unit test timing |
| Mutation score, domain | 90 or more | StrykerJS break threshold |
| Mutation score, application | 80 or more | StrykerJS break threshold |

## Scenario Paths

**Happy path:**

> Discovery selects the highest scoring live combination. The store keeps the choice with its rationale and catalogue version.

**First-run path:**

> With no past selections, every combination counts as never run. The highest priority wins, and the tie breaks by entry id.

**Error / sad path:**

> An invalid catalogue lists every error and selects nothing. A host outside the allowlist fails the check.

**Cross-session continuity:**

> Past selections live in PostgreSQL. A restarted worker reads them and keeps the rotation.

## Acceptance Criteria

- [ ] `parseCatalogue` accepts the example catalogue and lists every error in a broken one.
- [ ] `isHostAllowed` accepts only HTTPS URLs on a listed host with no credentials.
- [ ] `selectCoverage` picks the highest score and records the rationale. Entries past their review date never run.
- [ ] `selectNextCoverage` stores each selection, and the next call rotates to another combination.
- [ ] The selection store contract suite passes against the fake and PostgreSQL.
- [ ] `pnpm catalogue:check` exits 0 for the example and 1 for a broken file.
