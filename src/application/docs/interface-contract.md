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
| `ModelCallStore` | `record` refuses a second call with the same id. `get(id)` reads one. `forCorrelation(id)` lists calls by start time, then by id |
| `FixWorkspaceFactory` | `prepare(spec)` returns a `FixWorkspace` on a fresh copy of the base branch |
| `FixWorkspace` | `read` and `write` inside the copy, `runCheck` with exit code and timeout, `commitAndPush(branch, message)`, and `dispose` |
| `PullRequestHost` | `findOpen(branch)` returns an open pull request or `undefined`. `open(request)` opens one |
| `Clock` | `now()` returns an ISO-8601 time |
| `IdGenerator` | `next()` returns a new finding id or lease token |
| `SecurityEventSink` | `record(event)` stores one `denied-transition`, `blocked-request`, or `denied-model-call` event |

## Demo

`pnpm demo` prints one JSON line per event and exits 0. On the first failed step it prints `{"error": outcome}` and exits 1.

## Triage run

`triageFinding(deps, { findingId, catalogue, actorId, correlationId })` triages one Candidate with the `triage` role.

1. A blank finding, actor, or correlation id gives `invalid-command`. A missing finding gives `not-found`, and a missing signal gives `no-signal`. A finding in any state but Candidate gives `not-candidate`.
2. The finding moves to Triaging. The dedup key is the SHA-256 hex of the `dedup/v1` basis.
3. A policy rejection moves it to Rejected. The key gets no registration.
4. A finding that is not the primary of its key moves to Duplicate with the reason `duplicate-of:{primaryId}`. A primary still in Triaging gets a new decision with the new sighting count.
5. A promoted primary moves to Ready with the evidence reference `observation:{observationId}`. A deferred one stays in Triaging.
6. Each outcome records one decision with `triage-policy/v1`, the classification, and the sighting count.

A transition that does not commit throws. Each move carries an idempotency key, so a retry after a crash replays the moves that already committed.

## Model call

`callModel(deps, { prompt, untrusted, actorId, role, correlationId, config })` runs one model call.

1. A blank actor, correlation id, or model id, or a prompt problem, gives `invalid-command` and records nothing.
2. A role outside the prompt's list gives `denied`. It records a `denied-model-call` security event and reaches no provider.
3. Redacted text over the prompt limit gives `rejected` with `input-too-large`. No provider call runs.
4. A provider failure gives `failed` with its category and zero tokens.
5. Otherwise the output policy decides `accepted`, `refused`, or `rejected`. Only `accepted` returns the output.
6. Each outcome but `invalid-command` records one call. A call that reaches the provider also records latency, tokens, cost, and a SHA-256 digest of the sent text. The record never holds the text.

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
