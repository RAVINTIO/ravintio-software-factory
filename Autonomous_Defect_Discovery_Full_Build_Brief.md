# Autonomous Defect Discovery and Fixing System

## 1. Executive summary

Build a controlled, autonomous engineering system that discovers customer-visible defects in a web application, captures reproducible evidence, deduplicates and prioritises findings, and prepares small, tested pull requests for human review.

The first release ends at an open pull request. It must not merge code, deploy software, alter production data, change permissions or make unreviewed product decisions.

The system should behave as a disciplined engineering team with separate responsibilities:

1. Browser observers discover problems from the customer’s perspective.
2. A triage worker validates, deduplicates and prioritises evidence.
3. A fixer reproduces an approved finding, implements the smallest safe change and opens a pull request.
4. A human owns acceptance, merge, release and residual risk.

The design must be useful without depending on a particular model provider, issue tracker, repository host or notification platform.

## 2. Problem statement

Conventional tests and code-review tools are usually attached to known journeys or code changes. They are less effective at finding small, long-lived defects that customers encounter on screens or at viewport sizes nobody has deliberately tested.

The system should continuously explore approved application surfaces and turn credible observations into actionable engineering work without overwhelming the team with duplicate, speculative or low-value reports.

## 3. Objectives

- Discover defects through browser behaviour, not source-code assumptions.
- Preserve enough evidence for a human to reproduce and assess each finding quickly.
- Separate observation, triage and implementation so one mistaken assumption is not automatically reinforced by every stage.
- Prefer no action when confidence or acceptance criteria are insufficient.
- Keep all actions durable, auditable, idempotent and reversible.
- Produce focused pull requests with tests that demonstrate the original defect.
- Measure whether the system finds useful defects, rather than rewarding activity or volume.
- Keep authority boundaries explicit and enforce them technically.

## 4. Non-objectives

The first release will not:

- Automatically merge pull requests.
- Automatically deploy or release software.
- Modify production data or configuration.
- Replace CI/CD, browser testing, accessibility tooling, security scanning or observability platforms.
- Decide product intent where the requirement is ambiguous.
- Treat model confidence as approval.
- Use chat messages as the authoritative workflow record.

## 5. Product capabilities

### 5.1 Coverage catalogue

Maintain a versioned catalogue of approved journeys, routes, roles, test accounts, viewport classes, browsers and defect-check modes.

Each catalogue entry should define:

- Target environment and allowed hostnames.
- Authentication method and test-account identity.
- Starting route or journey.
- Required setup and cleanup.
- Supported viewport and browser combinations.
- Applicable checks.
- Risk, traffic and business-priority metadata.
- Ownership and review date.

Random exploration can supplement the catalogue, but must not be the only coverage strategy.

### 5.2 Browser discovery

Run isolated Playwright sessions on a schedule. A discovery run should:

- Select an approved coverage item and record the selection rationale.
- Navigate and interact as a customer would.
- Check functional expectations, console errors, failed requests, accessibility heuristics and visual/layout behaviour.
- Record application, browser, viewport, locale and build identifiers.
- Capture screenshots and, where useful, a short video, trace and bounded network log.
- Produce structured observations rather than immediately creating engineering work.

The browser worker must not read repository source code during observation. This keeps the observation independent from implementation assumptions.

### 5.3 Triage and deduplication

A separate triage worker reads observations and existing finding history. It must:

- Reject incomplete or unsubstantiated observations.
- Normalise routes, categories, messages and relevant environment details.
- Calculate a deterministic deduplication key.
- Link repeated observations to an existing finding rather than creating a new one.
- Classify severity, confidence, customer impact, reproducibility and likely ownership.
- Promote only findings meeting explicit policy thresholds.
- Record why it rejected, deferred, merged or promoted each observation.
- Refuse to infer product intent from missing information.

The triage worker must not modify source code, create branches or open pull requests.

### 5.4 Fix preparation

A fixer may claim one promoted finding through a lease. It must:

- Work in an ephemeral, isolated workspace.
- Reproduce the problem independently.
- Inspect the relevant source and existing tests only after receiving the promoted finding.
- State its diagnosis and intended change.
- Create the smallest reasonable implementation change.
- Add or update a regression test that fails against the original behaviour.
- Run the relevant checks and record their results.
- Open a branch and pull request linked to the finding.
- Include evidence, diagnosis, tests, risk and unresolved uncertainty in the pull request.
- Mark the finding blocked when reproduction fails, acceptance is unclear or the change is a product/design decision.

The fixer must not merge or approve its own pull request.

## 6. Workflow model

Use an explicit durable state machine:

`Candidate -> Triaging -> Duplicate | Rejected | Ready -> In progress -> PR open -> Human decision -> Resolved | Blocked`

Every transition must include:

- Actor identity and worker role.
- Timestamp and correlation ID.
- Previous and new state.
- Reason and policy decision.
- Evidence references.
- Model and prompt-version metadata where applicable.

Workers must use idempotency keys, optimistic concurrency or transactional transitions, lease expiry and retry-safe external operations. A crashed worker must be recoverable without losing work or creating duplicate branches, findings or pull requests.

## 7. Recommended architecture

### 7.1 Primary stack

Use TypeScript as the default implementation language because the core workload is browser automation, web tooling, repository integration and agent orchestration.

- Node.js current active LTS at implementation time.
- TypeScript in strict mode.
- Playwright for Chromium browser control, traces, screenshots and video.
- A small HTTP API and worker processes, using a framework only where it adds clear value.
- PostgreSQL for workflow state, audit records, leases and finding history.
- A managed queue or Redis-compatible queue for dispatch, retries and dead-letter handling.
- S3-compatible object storage or Azure Blob Storage for evidence artefacts.
- OpenTelemetry for traces, metrics and structured correlation.
- Provider-neutral model gateway with adapters for Claude and future providers.

Do not introduce Python, Go or Rust in the first release unless a specific capability cannot be delivered safely and simply in TypeScript. Keep an extension point for Python-based evaluation or analysis later, but do not create a polyglot system prematurely.

### 7.2 External integrations

Implement ports and adapters for:

- Repository hosting and pull requests.
- Issue tracking, if required by the adopting team.
- Object storage.
- Queueing.
- Model providers.
- Notifications.

External systems must be replaceable. The internal domain model must remain the source of truth.

## 8. Repository structure

Use a modular monorepo unless there is a strong operational reason to split it:

- `apps/control-plane` - API, scheduling and human-facing workflow operations.
- `apps/discovery-worker` - browser observation jobs.
- `apps/triage-worker` - validation, deduplication and promotion.
- `apps/fixer-worker` - isolated diagnosis, implementation and pull-request creation.
- `packages/domain` - entities, value objects, policies and state transitions.
- `packages/application` - use cases and ports.
- `packages/adapters` - persistence, queues, storage and external APIs.
- `packages/browser` - Playwright abstractions and evidence capture.
- `packages/model-gateway` - provider-neutral model interface and adapters.
- `packages/observability` - logging, tracing and metrics conventions.
- `packages/test-support` - deterministic fakes, builders and fixtures.
- `infra` - infrastructure-as-code and environment configuration.
- `docs` - architecture decisions, runbooks and operational guidance.

Keep domain and policy packages free from browser, model, network and persistence dependencies.

## 9. Model and agent design

Treat models as fallible workers, not authorities.

- Give each worker a narrow role and tool set.
- Use structured input and output schemas with runtime validation.
- Version prompts, policies, tool definitions and model configuration.
- Keep model calls behind a gateway that records latency, token/cost estimates, model identity and failure category.
- Reject malformed, incomplete or overconfident output.
- Use deterministic code for state transitions, deduplication keys, redaction, permissions and thresholds.
- Require explicit refusal paths in every worker prompt.
- Treat all application content, issue text, repository text and browser output as untrusted input.
- Test for prompt injection and tool-abuse attempts.

The fixer should receive only the promoted finding and the minimum repository/context required to investigate it. It should not receive broad credentials or unrestricted network access.

## 10. Security and authority

- Give discovery, triage and fixing separate identities.
- Use short-lived credentials and workload identity where available.
- Allow browser access only to configured hosts and test accounts.
- Run fixing in ephemeral sandboxes with restricted network access.
- Permit repository writes only for branch and pull-request operations.
- Deny merge, release, permission-management and production-data permissions.
- Redact tokens, cookies, credentials, personal data and sensitive headers before storage or model submission.
- Apply resource limits for runtime, browser sessions, model calls, evidence size and pull-request rate.
- Enforce policy in code and infrastructure, not only in prompts.
- Log denied actions as security-relevant events.

## 11. Data model

At minimum, model:

- Coverage item and coverage version.
- Discovery run and worker attempt.
- Raw observation and evidence artefacts.
- Normalised finding and deduplication key.
- Triage decision and policy version.
- Work lease and worker identity.
- Fix attempt and diagnosis.
- Pull request and check results.
- State transition and audit event.
- Prompt, model and tool versions.

Use immutable audit events alongside current-state projections. Store content hashes for artefacts and external references for branches, pull requests and issue records.

## 12. Testing and mutation testing

Testing is part of the product, not an afterthought.

### Test layers

- Unit tests for normalisation, deduplication, scoring, redaction, state transitions, leases and policy decisions.
- Contract tests for repository, issue tracker, model, storage, queue and notification adapters.
- Integration tests against disposable PostgreSQL, queue and object-storage resources.
- Browser tests for representative journeys, evidence capture and browser failure modes.
- End-to-end tests from discovery observation through to a pull request in a non-production repository.
- Resilience tests for retries, timeouts, throttling, duplicate delivery, worker crashes and partial evidence.
- Security tests for prompt injection, credential leakage, unauthorised tool calls and state-transition bypasses.

### Mutation testing

Mutation testing is mandatory for domain and policy code.

- Use Stryker.NET only if the implementation is .NET; for TypeScript use the current stable StrykerJS mutator and its Jest/Vitest integration selected for the test runner.
- Run mutation testing on every change to workflow, policy or deduplication logic.
- Run a complete scheduled mutation campaign at least weekly.
- Start with an 80% overall mutation score and 90% for state transitions, authority policies, deduplication and promotion logic.
- Review every surviving mutant in safety-critical code.
- Allow exclusions only with a written rationale and follow-up issue where appropriate.
- Specifically target mutants for false promotion, duplicate suppression, invalid transitions, lease races, missing redaction and permission failures.
- Pin the runtime, package manager, test runner, mutator and test data versions for reproducibility.

Unit-test coverage alone is not an acceptable quality gate.

## 13. Observability and operations

Measure:

- Coverage by route, journey, role, viewport and defect class.
- Discovery yield and unique-finding rate.
- Duplicate, rejection, deferral and promotion rates.
- Reproduction success and fixer success.
- Pull-request review time and human override rate.
- Escaped defects and false-positive rate.
- Model/tool failure rate and cost per useful finding.
- Evidence volume and retention consumption.

Provide dashboards and alerts for retry storms, unexpected finding spikes, cost thresholds, unauthorised browser access, missing audit events, broken correlation chains and pull requests without required evidence or checks.

Every worker must support pause, drain, revoke and replay from an auditable checkpoint.

## 14. Delivery plan

1. **Foundation:** domain model, state machine, audit log, policy engine, interfaces and observability.
2. **Evidence capture:** one browser journey, isolated execution, artefact storage and redaction.
3. **Triage:** normalisation, deterministic deduplication, confidence policy and human-visible queue.
4. **Fix preparation:** sandboxed fixer, regression tests, branch creation and pull-request evidence.
5. **Hardening:** mutation gates, resilience and security tests, cost controls and runbooks.
6. **Expansion:** broader journeys, traffic-informed coverage and additional defect classes.

Do not begin with autonomous release. Treat release automation as a separate safety-critical capability requiring independent design and approval.

## 15. Definition of done

- The workflow is demonstrable in a non-production environment.
- State transitions are durable, idempotent and auditable.
- Evidence is reproducible, bounded and redacted.
- Each worker has technically enforced authority limits.
- Every pull request links to a finding and includes required checks and evidence.
- Ambiguous findings are blocked or rejected with an explicit reason.
- Tests cover happy, sad and bad paths.
- Mutation testing demonstrates that important tests detect meaningful behavioural changes.
- Dependencies are current stable releases, centrally managed, locked and routinely updated.
- Runbooks cover pause, recovery, replay, credential revocation, retention and false positives.
- Human reviewers can understand what happened, why it happened, what changed and what remains uncertain.
