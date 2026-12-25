# Application - interface contract

Import from `@ravintio/application`.

## Use cases

| Function | Order of checks |
|----------|-----------------|
| `recordCandidate(deps, command)` | blank key, seen key, domain decision, commit with expected version 0 |
| `transitionFinding(deps, command)` | blank key, seen key, unknown finding, version mismatch, domain decision, commit |
| `acquireLease(deps, command)` | unknown finding, `decideLease` with the clock time and a new token, guarded `put` |
| `releaseLease(deps, command)` | `remove` with the token |
| `selectNextCoverage(deps, command)` | blank correlation id, `latest`, `selectCoverage` with the clock time, `record` |
| `recordObservation(deps, command)` | blank correlation id, timestamps, redaction, `boundEvidence`, screenshot `put`, `record` |
| `runDiscovery(deps, command)` | timeout range, `selectNextCoverage`, the runner for Chromium only, one security event per blocked request, `recordObservation` |
| `checkCatalogueText(text)` | JSON parse, then `parseCatalogue`. Returns the exit code and output lines of `pnpm catalogue:check` |
| `controlWorker(deps, command)` | blank field or unknown command, human role, listed operator, `decideWorkerControl` on the stored state, guarded `applyControl` |
| `runWorkerStep(deps, command)` | blank field, credential in a fix remote URL, credential in the step command, `mayStartStep`, started checkpoint, the step, finished checkpoint |
| `replayCheckpoint(deps, command)` | blank field, human role, listed operator, known checkpoint, then `runWorkerStep` with the stored step |
| `pruneCheckpoints(deps, command)` | blank field, days from 1 to 3650, human role, listed operator, `pruneCheckpoints` on the store |
| `pruneSecurityEvents(deps, command)` | blank actor or correlation id, days from 90 to 3650, human role, listed operator, `pruneBefore` on the store |

## Outcomes

| Kind | Meaning |
|------|---------|
| `committed` | The store holds the new finding and event |
| `rejected` | The domain refused. Nothing changed |
| `version-conflict` | The caller read a stale version. Read the finding again and retry with its current version |
| `not-found` | No finding has that id |
| `invalid-command` | The idempotency key is blank |

`acquireLease` returns `acquired`, `held`, `rejected`, `conflict`, or `not-found`. A `conflict` means another worker wrote the lease first. `releaseLease` returns `released` or `not-holder`. `selectNextCoverage` returns `selected`, `none`, or `invalid-command`. It writes a record only for `selected`. `recordObservation` returns `recorded` or `invalid-command`. `runDiscovery` returns `observed`, `none`, or `invalid-command`. A browser other than Chromium gives an observation with outcome `unsupported-browser` and no run.

A seen key returns the stored outcome and writes nothing. The store keeps only committed outcomes. A repeated refused request therefore reaches the domain again. Each repeated role denial records one more security event.

## Ports

| Port | Contract |
|------|----------|
| `FindingStore` | `get`, `events`, `outcomeFor`, and `commit`. `commit` checks the expected version, then writes finding, event, and outcome together |
| `LeaseStore` | `get`, `put(lease, expectedToken)`, and `remove(findingId, token)`. `put` with `null` succeeds only when no lease exists. Otherwise the stored token must match |
| `CoverageSelectionStore` | `latest()` returns the newest selection of each combination. `record` appends one |
| `EvidenceStore` | `put(bytes, mediaType)` returns the SHA-256 digest and byte count. A repeated put stores nothing new. `get` refuses a digest that is not 64 lowercase hex characters |
| `ObservationStore` | `record`, `get(id)`, and `recent(limit)`, newest first |
| `JourneyRunner` | `run(request)` loads the start URL and returns a raw journey |
| `FindingSignalStore` | `record` stores one signal for each Candidate and refuses a second for the same finding. `get(findingId)` reads it back |
| `TriageStore` | `register(key, findingId, observationId, at)` returns the primary and the count of distinct observations. `record` appends a decision. `decisions(findingId)` lists them by time, then by record order |
| `ModelProvider` | `complete(request)` returns `completed` with text and tokens, or `failed` with one of 8 categories |
| `ModelCallStore` | `record` refuses a second call with the same id. `get(id)` reads one. `forCorrelation(id)` lists calls by start time, then by id. `spentSince(since)` sums the cost estimates of calls that started at or after `since`, to 6 decimal places |
| `OperatorDirectory` | `isOperator(actorId)` is true when the directory lists that exact id |
| `FixWorkspaceFactory` | `prepare(spec)` returns a `FixWorkspace` on a fresh copy of the base branch |
| `FixWorkspace` | `read` and `write` inside the copy, `runCheck` with exit code and timeout, `commitAndPush(branch, message)`, and `dispose` |
| `PullRequestHost` | `findOpen(branch)` returns an open pull request or `undefined`. `open(request)` opens one |
| `WorkerStore` | `getControl`, `applyControl(event, expectedVersion)`, `controlEvents` oldest first, `startCheckpoint`, `finishCheckpoint`, `getCheckpoint`, `checkpoints(workerId, limit)` newest first, and `pruneCheckpoints(before)`, which returns the removed count. A stale version gives `conflict` and writes nothing |
| `Telemetry` | `span(name, attributes, run)`, `count(name, value, attributes)`, and `record(name, value, attributes)` |
| `Clock` | `now()` returns an ISO-8601 time |
| `IdGenerator` | `next()` returns a new finding id or lease token |
| `SecurityEventSink` | `record(event, subject)` stores one event. `countSince(subject, since)` counts the subject's events at or after `since`. `pruneBefore(before)` removes events before `before` and returns the count |
| `SecurityEventStore` | A `SecurityEventSink` with `recent(limit)`, newest first by insertion order. `SECURITY_EVENT_KINDS` lists the six kinds |

## Demo

`pnpm demo` prints one JSON line per event and exits 0. On the first failed step it prints `{"error": outcome}` and exits 1.

## Triage run

`triageFinding(deps, { findingId, catalogue, actorId, correlationId })` triages one Candidate with the `triage` role.

1. A blank finding, actor, or correlation id gives `invalid-command`. A missing finding gives `not-found`, and a missing signal gives `no-signal`. A finding in any state but Candidate gives `not-candidate`. The one exception is a Triaging finding with its own `triage:claim:{findingId}` outcome and no decision. Triage resumes that crash case (ADR-0038).
2. The finding moves to Triaging. The dedup key is the SHA-256 hex of the `dedup/v1` basis.
3. A policy rejection moves it to Rejected. The key gets no registration.
4. A finding that is not the primary of its key moves to Duplicate with the reason `duplicate-of:{primaryId}`. A primary still in Triaging gets a new decision with the new sighting count.
5. A promoted primary moves to Ready with the evidence reference `observation:{observationId}`. A deferred one stays in Triaging.
6. Each outcome records one decision with `triage-policy/v1`, the classification, and the sighting count.

A transition that does not commit throws. Each move carries an idempotency key, so a retry after a crash replays the moves that already committed.

## Model call

`callModel(deps, { prompt, untrusted, actorId, role, correlationId, config })` runs one model call.

1. A blank actor, correlation id, or model id, a prompt problem, or an invalid `config.spendLimit` gives `invalid-command` and records nothing.
2. A role outside the prompt's list gives `denied`. It records a `denied-model-call` security event and reaches no provider.
3. Redacted text over the prompt limit gives `rejected` with `input-too-large`. No provider call runs.
4. The spend check sums `spentSince` for the last `windowHours`. At or above `limitUsd`, the result is `denied` with the reason `spend limit reached`. No provider call runs, and it records no security event.
5. A provider failure gives `failed` with its category and zero tokens.
6. Otherwise the output policy decides `accepted`, `refused`, or `rejected`. Only `accepted` returns the output.
7. Each outcome but `invalid-command` records one call. A call that reaches the provider also records latency, tokens, cost, and a SHA-256 digest of the sent text. The record never holds the text.

`ModelGatewayConfig` requires `modelId`, `pricing`, and `spendLimit`. Calls that run at the same moment can each pass the spend check.

The output is a proposal only. `callModel` moves no finding.

## Fix run

`fixFinding(deps, command)` turns one Ready finding into one pull request with the `fixer` role.

1. A blank finding id, actor id, or correlation id gives `invalid-command`. A missing finding gives `not-found`. A lease of another holder gives `lease-held`.
2. Ready moves to InProgress with the key `fix:{findingId}:start`. An InProgress finding continues. Any other state gives `not-ready`.
3. An open pull request on `fix/{findingId}` moves the finding to PrOpen and gives `pr-open` with `reused: true`. No model call runs.
4. The journey runs again. No matching signal gives Blocked with `not-reproduced`. A missing stored signal, observation, or catalogue entry gives the same. A reproduction that cannot be recorded gives `invalid-command`.
5. The workspace clones the base branch and reads each context path. `callModel` asks for one proposal with `fix-proposal` v1.
6. An `invalid-command` model outcome passes through unchanged. Any outcome other than `accepted` gives Blocked with `model-{kind}`.
7. `checkChangeSet` checks the change. The first problem gives Blocked with `policy-{code}`.
8. The workspace writes the test and runs the check, then writes the source and runs it again. `decideRegressionProof` gives Blocked with `proof-{reason}` unless the test fails before and passes after.
9. The workspace commits and pushes the `fixBranchName` branch. The host opens one pull request with the `renderPullRequest` text. The finding moves to PrOpen with `pr:{url}`.

Blocked moves use the key `fix:{findingId}:blocked`, and PrOpen moves use `fix:{findingId}:pr`. A thrown workspace or host error gives `error` with its stage, and the finding stays in InProgress. The run always disposes of the workspace and releases the lease. `fixFinding` never merges.

A model call that the spend limit denies gives `spend-limited`. The finding stays in InProgress with no Blocked event, so a later run resumes it.

A model call that fails with a category in `TRANSIENT_MODEL_FAILURES` gives `model-unavailable` with that category. The list holds `timeout`, `rate-limited`, `provider-error`, and `network`. The finding stays in InProgress, as for a spend denial. Any other failed category gives Blocked with `model-failed` (ADR-0036).

## Worker controls

`controlWorker(deps, { workerId, command, actorId, role, reason, correlationId })` changes the control state of one worker.

1. A blank field or an unknown command gives `invalid-command`.
2. A role other than `human` gives `denied` and records a `denied-worker-control` security event with the reason `role`. A `human` actor that the directory does not list gets the same, with `unregistered-operator`.
3. A worker with no stored state counts as `running`. A refused command gives `refused` with the domain reason.
4. The store writes the new state and one audit event together. A lost race gives `conflict`. Otherwise the result is `applied` with the event.

A control takes effect at the next step. A step that is running finishes.

## Worker steps and replay

`runWorkerStep(deps, { workerId, step, correlationId, replayOf? })` is the gate for `discovery`, `triage`, and `fix` steps.

1. A blank id gives `invalid-command`. So does a fix step whose remote URL holds a user name or password. So does a step whose command holds a credential, with `the step command holds a credential`. The gate never redacts a command.
2. A worker that is not `running` gives `held` with its state. No checkpoint and no step run.
3. The store records a `started` checkpoint with the step command.
4. The step runs `runDiscovery`, `triageFinding`, or `fixFinding`.
5. The checkpoint finishes with the outcome kind, and the result is `ran`. A thrown error finishes it as `failed` with the error class name, then rethrows.

`replayCheckpoint(deps, { checkpointId, actorId, role, correlationId })` needs the `human` role and a listed actor id. Otherwise it gives `denied` with a `denied-worker-control` event. An unknown checkpoint id then gives `not-found`. It reruns the stored step and sets `replayOf` on the new checkpoint. The use cases keep their idempotency keys.

## Checkpoint retention

`pruneCheckpoints(deps, { olderThanDays, actorId, role, correlationId })` removes old checkpoints.

1. A blank actor or correlation id gives `invalid-command`. So does `olderThanDays` that is not a whole number from 1 to 3650.
2. A role other than `human`, or an unlisted actor id, gives `denied` and records a `denied-checkpoint-prune` security event with its reason.
3. The cutoff is the clock time minus the days. The store removes `finished` and `failed` checkpoints that finished before it.
4. The store keeps each checkpoint that a kept checkpoint names in `replayOf`, through the whole chain. It never removes a `started` checkpoint or a control event.
5. The result is `pruned` with `removed` and `before`.

## Security events

The kinds are:

- `denied-transition`
- `blocked-request`
- `denied-model-call`
- `denied-worker-control`
- `denied-checkpoint-prune`
- `denied-security-prune`

The worker control and both prune events carry a `reason` from `DENIAL_REASONS`: `role` or `unregistered-operator`.

Application redacts the URL of a `blocked-request` event before the sink records it. Other kinds pass unchanged.

`securityEventSubject(event)` gives `entry:{entryId}` for a `blocked-request`, and `actor:{actorId}` for every other kind. `SECURITY_EVENT_LIMIT` is `{ maxPerSubject: 100, windowMinutes: 60 }`. Before each write, application counts the subject's events of the last 60 minutes. At 100 or more, it stores nothing and counts `ravintio.security.suppressed_events` with the kind. The use case that raised the event continues.

## Security event retention

`pruneSecurityEvents(deps, { olderThanDays, actorId, role, reason, correlationId })` removes old security events. The command carries `reason`, but the use case does not check or store it.

1. A blank actor or correlation id gives `invalid-command`. So does `olderThanDays` that is not a whole number from 90 to 3650. `SECURITY_EVENT_RETENTION_DAYS` holds both limits.
2. A role other than `human` gives `denied` with `role`. An unlisted actor id gives `denied` with `unregistered-operator`. Each records a `denied-security-prune` event, subject to the event limit.
3. The store removes events that occurred before the clock time minus the days.
4. The result is `pruned` with `removed` and `before`.

## Telemetry

`SPAN_NAMES`, `COUNTER_NAMES`, `HISTOGRAM_NAMES`, and `TELEMETRY_ATTRIBUTE_KEYS` list every name a signal may use. `telemetryAttributes(input)` keeps allowlisted keys only. It keeps finite numbers, booleans, and strings of at most 128 id characters. Every attribute passes through it.

| Source | Signals |
|--------|---------|
| `runWorkerStep` | span `worker.step`, counter `ravintio.worker.steps`, histogram `ravintio.worker.step.duration` in milliseconds |
| `controlWorker` | span `worker.control`, counter `ravintio.worker.controls` |
| `pruneCheckpoints` | span `worker.prune`, counter `ravintio.worker.checkpoints.pruned` |
| Each finding transition | span `finding.transition`, and counter `ravintio.finding.transitions` when it commits |
| `callModel` | span `model.call`, counters `ravintio.model.calls`, `ravintio.model.tokens`, and `ravintio.model.spend_denials`, histogram `ravintio.model.cost` in USD |
| Each journey run | span `browser.session`, counters `ravintio.browser.sessions` and `ravintio.browser.blocked_requests` |
| Each stored security event | counter `ravintio.security.events` |
| Each security event over the limit | counter `ravintio.security.suppressed_events` |
| `pruneSecurityEvents` | span `security.prune`, counter `ravintio.security.events_pruned` |
