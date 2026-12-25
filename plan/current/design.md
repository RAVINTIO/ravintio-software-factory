# Design - 0000010-operator-identity-and-cost-limits

## Feature
- Problem: any caller that claims the `human` role can control workers, replay steps, and prune checkpoints. Model calls also run with no spend limit. Operators and security reviewers carry the risk.
- Adoption mode: standard-iterative (signal: `plan/_archive/0000009-hardening-and-runbooks-2026-12-25/` exists)
- Feature ID: 0000010-operator-identity-and-cost-limits
- Version: 0.10.0 (minor bump from 0.9.0)
- Discovery: see `plan/current/discovery.md`

## Product Layer
- User stories:
  - US-033: As a security reviewer, I rely on human-only actions to refuse an unlisted actor id, so that a role claim alone grants nothing
  - US-034: As an operator, I list operator ids in a JSON file that the system never writes, so that it cannot change its own permissions
  - US-035: As an operator, I set a spend limit over a time window, so that model calls stop before cost runs away
- Acceptance criteria confirmed: 3 (see `plan/current/feature-brief.md`)
- Constraints: no component writes the directory file. The spend check runs before any provider request.
- Integrations: none new

## Architecture Layer
- Latency target: the directory check is one set lookup in memory. The spend check is one indexed sum query for each model call
- Availability target: a malformed directory file fails the load, so a worker never starts with a partial directory
- Scalability target: the directory holds at most 1000 ids. The spend sum reads one index range on `model_calls.started_at`
- Security:
  - Auth strategy: the role check stays first. A `human` actor also needs an id that the operator directory lists. The directory authenticates nothing. The operator CLI in row 14 supplies the id from the operator's session.
  - The directory is a JSON file that a human edits. The system reads it once at load and never writes it, so it cannot grant itself a permission.
  - A denied worker control or prune event carries `reason: "role"` or `reason: "unregistered-operator"`.
  - The spend limit counts every stored call's estimated cost in the window. Calls in flight at the same moment can each pass the check, so spend can pass the limit by their cost.
  - Data class: internal. Operator ids are not secret.
- Data privacy: the directory holds ids only, with no names or emails
- Observability: a call that the spend limit denies counts on `ravintio.model.calls` with outcome `denied`, and on a new counter `ravintio.model.spend_denials`
- Cost boundary: the spend limit is the cost boundary. `ModelGatewayConfig` requires it

## Engineering Layer
- Stack: TypeScript 7 strict on Node.js 26 LTS, pnpm 12, Vitest 5, StrykerJS 10, and `pg` 8. Build target: local.
- Components:
  - `domain`: adds `parseOperatorDirectory(text)`, `checkSpendLimit(limit)`, and `decideSpend(spentUsd, limit)`.
  - `application`: adds the `OperatorDirectory` port to `Dependencies`, the directory check in the three human-only use cases, and the event `reason`.
  - `application`: adds the required `spendLimit` on `ModelGatewayConfig`, `spentSince` on `ModelCallStore`, and the spend check in `callModel`.
  - `test-support`: adds `InMemoryOperatorDirectory`, `spentSince` on the in-memory model call store, and contract cases. `fakeDependencies` lists `operator-1`.
  - `adapters`: adds `loadOperatorDirectory(path)`, `spentSince` on `PostgresModelCallStore`, and `migrations/0009-model-calls-started-at.sql`.
- Data ownership: the human owns the directory file. `application` owns model calls (ADR-0004). Adapters read both.
- Deployment: none
- API versioning: none
- Dependency order: domain, application, test-support, adapters.

### Operator directory

- File format: `{ "version": 1, "operators": ["operator-1"] }`.
- `parseOperatorDirectory` returns `{ kind: "ok", operators }` or `{ kind: "invalid", problems }`. It lists every problem: bad JSON, a version other than 1, no operators, more than 1000, an id that fails `^[a-z0-9][a-z0-9._-]{0,63}$`, or a repeated id.
- `loadOperatorDirectory(path)` reads the file once with `readFile` and returns an `OperatorDirectory`. An invalid file throws an error that lists each problem.
- `OperatorDirectory.isOperator(actorId)` resolves to a boolean.
- `controlWorker`, `replayCheckpoint`, and `pruneCheckpoints` keep their field checks and role check. A `human` actor that the directory does not list gets `denied` and a security event with `reason: "unregistered-operator"`.

### Spend limit

- `SpendLimit` is `{ limitUsd, windowHours }`. `checkSpendLimit` accepts a limit above 0 and at most 100000, and a whole number of hours from 1 to 744.
- `ModelGatewayConfig` gains a required `spendLimit`. `callModel` gives `invalid-command` for an invalid one.
- After the prompt guard, `callModel` sums `spentSince(clock now minus the window)`. `decideSpend` denies when the sum is at or above the limit.
- A denied call stores a `ModelCall` with outcome `denied`, reason `spend limit reached`, and zero tokens and cost. It never reaches the provider and raises no security event.
- `fixFinding` gives `spend-limited` for a spend denial and keeps the finding in InProgress. Blocked is terminal, so a block would strand the finding.
- `ModelCallStore.spentSince(since)` sums `estimatedCostUsd` of calls whose `startedAt` is at or after `since`, rounded to 6 decimal places.
- Migration 0009 adds an index on `model_calls (started_at)`.

### Ports

- `OperatorDirectory`: `isOperator(actorId)`.
- `ModelCallStore` gains `spentSince(since)`.

## Component Paths
- src/domain/
- src/application/
- src/test-support/
- src/adapters/
- src/model-gateway/
- src/repository/
- src/observability/
- src/browser/
- src/quality-gates/
- package.json
- pnpm-lock.yaml
- product.yml
- README.md
- docs/
- plan/

## Scope
- In:
  - `parseOperatorDirectory`, `loadOperatorDirectory`, the `OperatorDirectory` port, its fake, and the check in the three human-only use cases.
  - The `reason` on denied worker control and prune events.
  - `checkSpendLimit`, `decideSpend`, the required `spendLimit`, `spentSince` in memory and on PostgreSQL, and migration 0009.
- Out: authentication of the actor id, any write to the directory, and a limit for each actor or prompt.
- Deferred:
  - The denial rate limit, event retention, the Go pin, and a mutation campaign, row 11.
  - ESLint and resilience tests, row 12.
  - A directory reload without a restart, row 14.

## Assumptions
- One spend window over all model calls is enough for now - impact if wrong: one busy role can use up the budget of another.

## Risks
- Concurrent calls pass the spend check together and overshoot the limit. Likelihood medium, impact low. Mitigation: each prompt caps its output tokens, so the overshoot stays below one call's cost for each call in flight.
- An operator removes their own id and loses control of the workers. Likelihood low, impact medium. Mitigation: the human edits the file and restarts the worker. The system never needs to write it.
- A caller claims a listed operator id. Likelihood medium, impact medium. Mitigation: row 14 binds the id to the operator's session in the CLI.

## Dependencies
- Upstream: rows 1 to 9
- Downstream: row 11 counts denials for the rate limit. Row 14 loads the directory and passes the operator id from the CLI
- Approved dependencies: none new

## Active Skills
None

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-034 - operator-directory-check | ravintio-implement | A port, a fake, and use case changes suit the TDD loop |
| REQ-035 - operator-directory-file | ravintio-implement | A pure parser and a file adapter suit the TDD loop |
| REQ-036 - spend-limit | ravintio-implement | A pure decision, a store method, and a contract suite suit the TDD loop |

## Repo Instructions
None

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 25 Dec 2026 @ 11:49 AM UTC
