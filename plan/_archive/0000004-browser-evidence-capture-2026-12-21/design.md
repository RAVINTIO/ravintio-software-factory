# Design - 0000004-browser-evidence-capture

## Feature
- Problem: discovery can choose a journey but cannot run it, and nothing stores what a browser saw.
- Adoption mode: standard-iterative (signal: `plan/_archive/0000003-coverage-catalogue-2026-12-21/` exists)
- Feature ID: 0000004-browser-evidence-capture
- Version: 0.4.0 (minor bump from 0.3.0)
- Discovery: see `plan/current/discovery.md`

## Product Layer
- User stories:
  - US-010: As a security owner, I rely on pure redaction rules, so that no token, cookie, or email reaches storage
  - US-011: As a triage owner, I read bounded observations with hashed artefacts, so that evidence stays small and verifiable
  - US-012: As a discovery owner, I run a selected entry in isolated Chromium, so that its errors and screenshot become evidence
- Acceptance criteria confirmed: 6 (see `plan/current/feature-brief.md`)
- Constraints: redaction runs before any write. The browser worker reads no repository source. Every request passes `isHostAllowed` first.
- Integrations: Chromium through Playwright, PostgreSQL, local file system

## Architecture Layer
- Latency target: one journey stops at 30 seconds
- Availability target: deferred to row 8, recorded in scope
- Scalability target: one journey per worker call. Evidence bounds cap each observation
- Security: a context route aborts any request that fails `isHostAllowed`, and the run records a `blocked-request` security event. Each run uses a fresh context with no stored state. Data class: internal. Redaction removes secrets and emails.
- Data privacy: emails become `[REDACTED:email]` before storage
- Observability: each observation keeps the selection id and the correlation id
- Cost boundary: evidence bounds cap storage per run

## Engineering Layer
- Stack: TypeScript 7 strict on Node.js 26 LTS, pnpm 12, Vitest 5, StrykerJS 10, `pg` 8.23.1, `playwright` 1.66.1, PostgreSQL 19 in CI. Build target: local.
- Components:
  - `domain`: adds `redactText`, `redactUrl`, `redactHeaders`, `boundEvidence`, and `DEFAULT_EVIDENCE_LIMITS`.
  - `application`: adds the `EvidenceStore`, `ObservationStore`, and `JourneyRunner` ports, `recordObservation`, and `runDiscovery`.
  - `browser` (new): `PlaywrightJourneyRunner`, which implements `JourneyRunner`.
  - `test-support`: adds `InMemoryEvidenceStore`, `InMemoryObservationStore`, `FakeJourneyRunner`, two contract suites, and fixture pages.
  - `adapters`: adds `FileEvidenceStore`, `PostgresObservationStore`, and `migrations/0003-observations.sql`.
- Data ownership: `application` owns observations and evidence (ADR-0004). Adapters store them through the ports.
- Deployment: none. A worker passes a Playwright launch config and a `pg.Pool`.
- API versioning: not applicable
- Dependency order: domain, application, test-support, adapters, browser.

### Redaction rules

| Input | Rule | Replacement |
|-------|------|-------------|
| Header named `authorization`, `proxy-authorization`, `cookie`, `set-cookie`, `x-api-key`, `x-auth-token`, or `x-csrf-token` | any case | `[REDACTED]` |
| URL user name or password | always | removed |
| URL query value whose name holds `token`, `key`, `secret`, `password`, `session`, `auth`, `code`, or `signature` | any case | `[REDACTED]` |
| URL fragment pair whose name holds one of the same words | any case | `[REDACTED]` |
| URL path JWT, bearer value, or email | always | the text rules below |
| Text `Bearer {value}` | any case | `Bearer [REDACTED]` |
| Text JWT, three base64url parts that start with `eyJ` | always | `[REDACTED:jwt]` |
| Text email address | always | `[REDACTED:email]` |
| Text URL | always | the URL rule above |

Each function returns the new value and a count of redactions.

### Evidence bounds

| Item | Limit | Over the limit |
|------|-------|----------------|
| Console lines | 50 | keep the first 50, count the rest in `dropped` |
| Failed, blocked, and page error lists | 50 each | same |
| Any text or URL | 2,048 characters | cut, and mark the item `truncated` |
| Screenshot | 2,000,000 bytes | drop the artefact and count it in `dropped` |

### Viewports

| Viewport | Size |
|----------|------|
| mobile | 390 by 844 |
| tablet | 820 by 1180 |
| desktop | 1440 by 900 |

### Journey outcomes

`completed`, `timeout`, `navigation-failed`, `page-crashed`, and `unsupported-browser`. Every outcome stores an observation.

## Component Paths
- src/domain/
- src/application/
- src/test-support/
- src/adapters/
- src/browser/
- .github/workflows/
- package.json
- pnpm-lock.yaml
- pnpm-workspace.yaml
- product.yml
- README.md
- docs/
- plan/

## Scope
- In: redaction, evidence bounds, the three ports, the two use cases, and the Playwright runner. Also fakes, contract suites, both stores, migration 0003, and a CI Chromium install.
- Out: Firefox and WebKit runs, video, traces, and interaction beyond page load.
- Deferred:
  - S3-compatible artefact storage, row 8.
  - Accessibility and layout checks, row 9.
  - Scheduled discovery runs, row 8.

## Assumptions
- Local Chromium build 1243 behaves like the CI build of Playwright 1.66.1 - impact if wrong: a browser test passes here and fails in CI.

## Risks
- A secret escapes redaction in a form the rules miss. Likelihood medium, impact high. Mitigation: redaction runs on every text and URL field, and mutation tests target each rule.
- A page reaches a host outside the entry. Likelihood medium, impact high. Mitigation: the context route aborts the request before it leaves the browser.

## Dependencies
- Upstream: rows 1 to 3
- Downstream: row 5 triage and deduplication
- Approved dependencies: playwright 1.66.1 (runtime, browser). Earlier approvals stay.

## Active Skills
None

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-011 - redaction-rules | ravintio-implement | Pure rules suit the TDD loop |
| REQ-012 - observation-record | ravintio-implement | Ports and contract tests suit the TDD loop |
| REQ-013 - browser-journey | ravintio-implement | Fixture pages drive the runner tests |

## Repo Instructions
None

## Confirmation

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 21 Dec 2026 @ 09:57 AM UTC
