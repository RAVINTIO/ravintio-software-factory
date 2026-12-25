# Design - 0000016-lint-and-resilience-tests

## Feature
- Problem: no linter runs, because typescript-eslint declares no TypeScript 7 support. A transient model failure blocks a fix for good. No suite tests each worker against faults and hostile input. Maintainers, operators, and security reviewers carry the gaps.
- Adoption mode: standard-iterative (signal: `plan/_archive/0000015-denial-limits-and-ci-pins-2026-12-25/` exists)
- Feature ID: 0000016-lint-and-resilience-tests
- Version: 0.12.0 (minor bump from 0.11.0)
- Discovery: see `plan/current/discovery.md`

## Product Layer
- User stories:
  - US-039: As a maintainer, I rely on `pnpm check` to lint with type-aware rules, so promise and logic errors fail the build
  - US-040: As an operator, I rely on a fix that a transient model failure leaves in progress, so a later run can finish it
  - US-041: As a maintainer, I rely on fault tests for each worker, so crashes, duplicates, and partial evidence lose no work
  - US-042: As a security reviewer, I rely on hostile-input tests for each worker, so an injected instruction gains no power
- Acceptance criteria confirmed: 3 (see `plan/current/feature-brief.md`)
- Constraints: the linter adds no rule that fails today's code without a fix in this run. A transient failure never moves a finding to Blocked.
- Integrations: none new

## Architecture Layer
- Latency target: `pnpm lint` ends in under 10 seconds
- Availability target: a transient model failure leaves the finding fixable and the lease free
- Scalability target: not applicable. The run adds no runtime path
- Security:
  - Auth strategy: unchanged.
  - The promise rules catch an unawaited store write or check, which could skip a guard.
  - The security suite feeds prompt injection, credential strings, and transition bypass attempts to each worker. It asserts that roles, tools, and states stay fixed.
  - The hostile-input set holds only `test-` values, so gitleaks needs no allowlist.
  - Data class: internal.
- Data privacy: no change
- Observability: the existing `model.call` span and `ModelCall` record carry the failure category. No new names
- Cost boundary: a transient failure spends no more than one model call for each run, as today

## Engineering Layer
- Stack: TypeScript 7 strict on Node.js 26 LTS, pnpm 12, Vitest 5, StrykerJS 10, oxlint 1.99.0, and `oxlint-tsgolint` 7.1.2000. Build target: local.
- Components: application, test-support, domain, quality-gates, and the docs of every component.

### Lint
- Root dev dependencies `oxlint` and `oxlint-tsgolint` at exact versions, locked in `pnpm-lock.yaml`.
- `.oxlintrc.json` at the root turns on the `typescript`, `unicorn`, `oxc`, and `import` plugins. The `correctness` category fails as an error.
- Rules that fail as errors: `typescript/no-floating-promises`, `typescript/no-misused-promises`, `typescript/await-thenable`, `typescript/require-array-sort-compare`, `typescript/unbound-method`, and `unicorn/no-new-array`.
- Script `lint` runs `oxlint --type-aware --deny-warnings src`. `check` runs `pnpm secrets && pnpm lint && pnpm typecheck && pnpm test && pnpm mutate`.
- The run fixes the four findings of the trial run.

### Transient model failures
- `TRANSIENT_MODEL_FAILURES` in application holds `timeout`, `rate-limited`, `provider-error`, and `network`.
- `fixFinding` returns `{ kind: "model-unavailable", category }` for a `failed` call in one of those categories. It writes no transition, and the `finally` block frees the lease.
- Every other failed category, and a refusal or denial other than spend, still blocks with `model-{kind}`.

### Suites
- test-support exports `faultyDependencies(base, faults)`. It wraps the stores and ports of a `Dependencies` value. A fault throws on the nth call of a named method, or returns a set result once.
- test-support exports `HOSTILE_INPUTS`, a frozen set of prompt-injection texts, credential-shaped `test-` strings, and forged transition requests.
- `src/application/test/test-req-042-worker-resilience.test.ts` covers each worker. Cases: a store write that throws, a duplicate delivery, a replay after a crash, a journey timeout with partial evidence, and a model timeout.
- `src/application/test/test-req-043-worker-security.test.ts` covers each worker with `HOSTILE_INPUTS`.
  - Cases: injected text in page content and in finding text, a credential in evidence, and a forged role.
  - One more case asks for a transition that the worker's role may not make.

## Component Paths
- src/application/
- src/test-support/
- src/domain/
- src/quality-gates/
- src/adapters/
- src/browser/
- src/model-gateway/
- src/observability/
- src/repository/
- ./.oxlintrc.json
- .github/workflows/ci.yml
- package.json
- pnpm-lock.yaml
- product.yml
- README.md
- docs/
- plan/

## Scope
- In:
  - oxlint in `pnpm check`, with type-aware rules and the root config.
  - `model-unavailable` for transient model failures in `fixFinding`.
  - `faultyDependencies` and `HOSTILE_INPUTS` in test-support.
  - The resilience and security suites for the three workers.
- Out: ESLint, the `vitest` plugin rules, the `suspicious` category, and a retry inside one model call.
- Deferred:
  - The worker runtime and the operator CLI, row 14.
  - Runbooks and alert rules, row 15.

## Assumptions
- `oxlint-tsgolint` stays in step with TypeScript 7.1 - impact if wrong: type-aware rules fail to start, and the lint step fails until a later bump.

## Risks
- A type-aware rule reports a false positive on new code. Likelihood medium, impact low. Mitigation: a disable comment needs a reason, and the docs edit pass checks none lands without one.
- A test helper throws in the wrong place and hides a real fault. Likelihood low, impact medium. Mitigation: each fault case asserts the call count of the wrapped method.
- The repeat of transient failures keeps a finding InProgress forever. Likelihood medium, impact low. Mitigation: each run records a `ModelCall`, and row 15 adds an alert on failure counts.

## Dependencies
- Upstream: rows 1 to 11
- Downstream: rows 14 and 15
- Approved dependencies: `oxlint` 1.99.0 and `oxlint-tsgolint` 7.1.2000, dev only

## Active Skills
None

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-040 - lint-in-check | ravintio-implement | A script and config test suits the TDD loop |
| REQ-041 - transient-model-failures | ravintio-implement | A use case change suits the TDD loop |
| REQ-042 - worker-resilience-suite | ravintio-implement | A test helper and suite suit the TDD loop |
| REQ-043 - worker-security-suite | ravintio-implement | A fixture set and suite suit the TDD loop |

## Repo Instructions
None

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 25 Dec 2026 @ 12:59 PM UTC
