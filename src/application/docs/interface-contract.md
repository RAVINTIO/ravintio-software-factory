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
| `checkCatalogueText(text)` | JSON parse, then `parseCatalogue`. Returns the exit code and output lines of `pnpm catalogue:check` |

## Outcomes

| Kind | Meaning |
|------|---------|
| `committed` | The store holds the new finding and event |
| `rejected` | The domain refused. Nothing changed |
| `version-conflict` | The caller read a stale version. Read the finding again and retry with its current version |
| `not-found` | No finding has that id |
| `invalid-command` | The idempotency key is blank |

`acquireLease` returns `acquired`, `held`, `rejected`, `conflict`, or `not-found`. A `conflict` means another worker wrote the lease first. `releaseLease` returns `released` or `not-holder`. `selectNextCoverage` returns `selected`, `none`, or `invalid-command`. It writes a record only for `selected`.

A seen key returns the stored outcome and writes nothing. The store keeps only committed outcomes. A repeated refused request therefore reaches the domain again. Each repeated role denial records one more security event.

## Ports

| Port | Contract |
|------|----------|
| `FindingStore` | `get`, `events`, `outcomeFor`, and `commit`. `commit` checks the expected version, then writes finding, event, and outcome together |
| `LeaseStore` | `get`, `put(lease, expectedToken)`, and `remove(findingId, token)`. `put` with `null` succeeds only when no lease exists. Otherwise the stored token must match |
| `CoverageSelectionStore` | `latest()` returns the newest selection of each combination. `record` appends one |
| `Clock` | `now()` returns an ISO-8601 time |
| `IdGenerator` | `next()` returns a new finding id or lease token |
| `SecurityEventSink` | `record(event)` stores one `denied-transition` event |

## Demo

`pnpm demo` prints one JSON line per event and exits 0. On the first failed step it prints `{"error": outcome}` and exits 1.
