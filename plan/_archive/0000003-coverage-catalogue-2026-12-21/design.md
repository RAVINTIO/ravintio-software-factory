# Design - 0000003-coverage-catalogue

## Feature
- Problem: discovery has no approved list of journeys and hosts, and no record of why it tests one entry before another.
- Adoption mode: standard-iterative (signal: `plan/_archive/0000002-durable-workflow-store-2026-12-21/` exists)
- Feature ID: 0000003-coverage-catalogue
- Version: 0.3.0 (minor bump from 0.2.0)
- Discovery: see `plan/current/discovery.md`

## Product Layer
- User stories:
  - US-007: As a coverage owner, I get every catalogue error at once, so that only approved entries reach discovery
  - US-008: As a discovery owner, I rely on a pure scoring rule, so that urgent and stale entries run first with a rationale
  - US-009: As an operator, I see each selection with its catalogue version and rationale in PostgreSQL, so that rotation survives a restart
- Acceptance criteria confirmed: 6 (see `plan/current/feature-brief.md`)
- Constraints: domain stays pure. A catalogue entry names a secret reference, never a credential. Hosts match exactly, with no wildcard.
- Integrations: PostgreSQL

## Architecture Layer
- Latency target: one selection over 500 entries with 9 combinations each takes under 20 ms
- Availability target: deferred to row 8, recorded in scope
- Scalability target: the store returns only the latest selection of each combination
- Security: `isHostAllowed` accepts HTTPS URLs on a listed host only, and refuses a URL with a user name or password. Parameterised SQL only. Data class: internal.
- Data privacy: no personal data. Test-account fields hold a secret reference name only.
- Observability: each selection keeps its correlation id
- Cost boundary: not constrained

## Engineering Layer
- Stack: TypeScript 7 strict on Node.js 26 LTS, pnpm 12, Vitest 5, StrykerJS 10, `pg` 8.23.1, PostgreSQL 19 in CI. Build target: local.
- Components:
  - `domain`: adds `parseCatalogue`, `isHostAllowed`, and `selectCoverage`.
  - `application`: adds the `CoverageSelectionStore` port, `selectNextCoverage`, and `src/catalogue-check.ts`.
  - `test-support`: adds `InMemoryCoverageSelectionStore`, `coverageSelectionStoreContract`, and `fixtures/coverage-catalogue.example.json`.
  - `adapters`: adds `PostgresCoverageSelectionStore` and `migrations/0002-coverage-selections.sql`.
- Data ownership: `application` owns coverage selections (ADR-0004). The catalogue file belongs to its coverage owner and the domain only reads it.
- Deployment: none
- API versioning: the catalogue carries an integer `version`. Each selection records it.
- Dependency order: domain, application, test-support, adapters.

### Catalogue entry

| Field | Rule |
|-------|------|
| `id` | lowercase letters, digits, and hyphens, 1 to 64 characters, unique |
| `environment` | non-blank |
| `allowedHosts` | at least one lowercase DNS name, with no scheme, port, or wildcard |
| `auth` | `{ "method": "none" }` or `{ "method": "test-account", "accountRef": "UPPER_SNAKE" }` |
| `startRoute` | starts with `/`, and never with `//` |
| `setup`, `cleanup` | lists of non-blank strings, which may be empty |
| `viewports` | non-empty subset of `mobile`, `tablet`, `desktop` |
| `browsers` | non-empty subset of `chromium`, `firefox`, `webkit` |
| `checks` | non-empty subset of `functional`, `console`, `network`, `accessibility`, `layout` |
| `risk`, `traffic`, `businessPriority` | `low`, `medium`, or `high` |
| `owner` | non-blank |
| `reviewBy` | a `YYYY-MM-DD` date |

### Selection rule

| Step | Rule |
|------|------|
| Live entries | entries whose `reviewBy` is today or later |
| Combinations | each live entry times its viewports times its browsers |
| Priority points | 10 times the sum of `risk`, `traffic`, and `businessPriority`, with low 1, medium 2, high 3 |
| Staleness | whole hours since the combination's latest selection, capped at 168. Never run counts as 168 |
| Score | priority points plus staleness |
| Tie break | entry id, then viewport, then browser, in ascending order |
| No live entry | `none` with reason `no-live-entries` |

## Component Paths
- src/domain/
- src/application/
- src/test-support/
- src/adapters/
- package.json
- product.yml
- README.md
- docs/
- plan/

## Scope
- In: catalogue parser, host check, selection rule, selection use case and port, in-memory and PostgreSQL stores, contract suite, `catalogue:check` command, and an example catalogue.
- Out: browser runs and random exploration.
- Deferred:
  - Browser runs against a selection, row 4.
  - Traffic-informed weights, brief stage 6.

## Assumptions
- Whole-hour staleness is precise enough for a schedule of hourly runs or slower - impact if wrong: two close runs pick the same combination.

## Risks
- A catalogue lists a production host by mistake. Likelihood medium, impact high. Mitigation: the owner reviews each entry by its `reviewBy` date, and selection skips an entry past it.
- A credential lands in the catalogue. Likelihood low, impact high. Mitigation: `accountRef` accepts only an `UPPER_SNAKE` reference name.

## Dependencies
- Upstream: 0000001-walking-skeleton, 0000002-durable-workflow-store
- Downstream: row 4 browser evidence capture
- Approved dependencies: no new dependency. Earlier approvals stay.

## Active Skills
None

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-008 - catalogue-validation | ravintio-implement | Pure parser suits the TDD loop |
| REQ-009 - selection-policy | ravintio-implement | Pure scoring rule suits the TDD loop |
| REQ-010 - selection-record | ravintio-implement | Port, stores, and contract tests suit the TDD loop |

## Repo Instructions
None

## Confirmation

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 21 Dec 2026 @ 09:21 AM UTC
