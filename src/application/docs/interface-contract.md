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
| `Clock` | `now()` returns an ISO-8601 time |
| `IdGenerator` | `next()` returns a new finding id or lease token |
| `SecurityEventSink` | `record(event)` stores one `denied-transition` or `blocked-request` event |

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
