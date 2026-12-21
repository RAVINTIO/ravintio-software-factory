# Design - 0000005-triage-and-deduplication

## Feature
- Problem: observations hold defect evidence, but nothing turns it into findings, merges repeats, or decides which findings a fixer may take.
- Adoption mode: standard-iterative (signal: `plan/_archive/0000004-browser-evidence-capture-2026-12-21/` exists)
- Feature ID: 0000005-triage-and-deduplication
- Version: 0.5.0 (minor bump from 0.4.0)
- Discovery: see `plan/current/discovery.md`

## Product Layer
- User stories:
  - US-013: As a triage owner, I rely on pure signal extraction and normalisation, so that the same defect always gets the same key
  - US-014: As a triage owner, I rely on a versioned policy, so that each finding gets a classification and a decision with a reason
  - US-015: As a discovery owner, I record one Candidate per signal, so that triage sees each defect once
  - US-016: As a triage owner, I triage one Candidate at a time, so that repeats merge and passing findings reach Ready
- Acceptance criteria confirmed: 6 (see `plan/current/feature-brief.md`)
- Constraints: discovery code passes only the discovery role, and triage code passes only the triage role. Triage reads no source code and opens no branch.
- Integrations: PostgreSQL

## Architecture Layer
- Latency target: one triage call under 50 ms with fakes
- Availability target: deferred to row 8, recorded in scope
- Scalability target: at most 20 signals per observation. Triage takes one finding per call
- Security: the use cases fix each role in code. The domain transition table refuses any other move. Every message is already redacted (ADR-0014). Data class: internal.
- Data privacy: signals copy only redacted observation text
- Observability: each decision keeps the actor, the correlation id, the policy version, and the reason
- Cost boundary: the signal cap bounds findings per observation

## Engineering Layer
- Stack: TypeScript 7 strict on Node.js 26 LTS, pnpm 12, Vitest 5, StrykerJS 10, `pg` 8.23.1, PostgreSQL 19 in CI. Build target: local.
- Components:
  - `domain`: adds `extractSignals`, `normaliseRoute`, `normaliseMessage`, `normaliseSignal`, `dedupBasis`, `classifySignal`, `decideTriage`, and the version constants.
  - `application`: adds the `FindingSignalStore` and `TriageStore` ports, candidate recording in `runDiscovery`, and `triageFinding`.
  - `test-support`: adds `InMemoryFindingSignalStore`, `InMemoryTriageStore`, and two contract suites.
  - `adapters`: adds `PostgresFindingSignalStore`, `PostgresTriageStore`, and migrations 0004 and 0005.
- Data ownership: `application` owns signals, keys, sightings, and decisions (ADR-0004). Adapters store them through the ports.
- Deployment: none
- API versioning: not applicable
- Dependency order: domain, application, test-support, adapters.

### Signal extraction

| Source | Condition | Category | Message |
|--------|-----------|----------|---------|
| outcome | `page-crashed` | `page-crash` | `page-crashed` |
| outcome | `navigation-failed` | `navigation-failure` | `navigation-failed` |
| outcome | `timeout` | `timeout` | `timeout` |
| page error | any | `page-error` | the error message |
| failed request | status 500 to 599 | `server-error` | `status {n}` |
| failed request | status 400 to 499 | `client-error` | `status {n}` |
| failed request | status 0 | `request-failure` | `request failed` |
| console | level `error`, text not starting with `Failed to load resource:` | `console-error` | the console text |

Order: the outcome signal, page errors, failed requests, then console errors. Extraction keeps the first 20 and counts the rest. The URL of a request signal is the request URL. Other signals take the start URL.

### Normalisation

| Part | Rule |
|------|------|
| Route | Path only, lower case, no query or fragment, no trailing slash except `/`. A digit segment becomes `:n`, a UUID `:uuid`, and a hex run of 16 or more `:hex`. An unparseable URL gives `:invalid` |
| Message | Applies to `page-error` and `console-error` only. URLs become `<url>`, UUIDs `<uuid>`, hex runs of 8 or more with a digit `<hex>`, quoted strings `<str>`, and digit runs `<n>`. Then lower case, single spaces, trimmed, and cut at 200 characters |
| Key basis | `dedup/v1\|{entryId}\|{category}\|{route}\|{message}` |
| Key | SHA-256 hex of the basis, computed in application |

### Triage policy `triage-policy/v1`

| Category | Severity |
|----------|----------|
| `page-crash` | critical |
| `navigation-failure`, `page-error`, `server-error` | high |
| `timeout`, `client-error`, `request-failure`, `console-error` | medium |

- Sightings: distinct observations under one key, this one included.
- Confidence: 1 sighting low, 2 medium, 3 or more high. Reproducibility: 1 sighting `once`, more `repeated`.
- Customer impact: the entry traffic level. Owner: the entry owner.
- Reject `unknown-entry` when the catalogue lacks the entry. Reject `empty-message` when a page or console message normalises to nothing.
- Promote critical or high severity at 2 or more sightings.
- Promote medium severity at 3 or more sightings when the impact is medium or high.
- Otherwise defer with `below-threshold`.

### Triage flow

1. Claim: Candidate to Triaging.
2. A reject decision moves the finding to Rejected.
3. Register the key and the observation. The first finding under a key becomes its primary.
4. A finding that is not the primary moves to Duplicate with the primary id in its reason. Triage then decides the primary again with the new sighting count, if the primary is still Triaging.
5. A primary that passes moves to Ready with its observation reference. A primary that fails stays Triaging with a deferral.
6. Every step records a decision with the policy version and the reason.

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
- In: signal extraction, normalisation, the key, the policy, candidate recording, `triageFinding`, both ports, fakes, contract suites, both stores, and migrations 0004 and 0005.
- Out: model-assisted triage and a queue screen.
- Deferred:
  - A scheduled triage loop, row 8.
  - Re-triage on a policy change, row 9.

## Assumptions
- One entry id per journey is a fair owner boundary - impact if wrong: a shared defect gets one finding per journey.

## Risks
- Normalisation merges two distinct defects. Likelihood medium, impact medium. Mitigation: the key keeps the route, the category, and the status code.
- Two workers register one key at once. Likelihood medium, impact high. Mitigation: the key row insert ignores a conflict, so one primary wins.

## Dependencies
- Upstream: rows 1 to 4
- Downstream: row 7 fixer reads Ready findings
- Approved dependencies: none new. Earlier approvals stay.

## Active Skills
None

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-014 - signals-and-keys | ravintio-implement | Pure rules suit the TDD loop |
| REQ-015 - triage-policy | ravintio-implement | Pure rules suit the TDD loop |
| REQ-016 - candidate-signals | ravintio-implement | Ports and contract tests suit the TDD loop |
| REQ-017 - triage-run | ravintio-implement | Ports and contract tests suit the TDD loop |

## Repo Instructions
None

## Confirmation

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 21 Dec 2026 @ 10:43 AM UTC
