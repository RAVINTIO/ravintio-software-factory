# Application - interface contract

Import from `@ravintio/application`.

## Use cases

| Function | Order of checks |
|----------|-----------------|
| `recordCandidate(deps, command)` | blank key, seen key, domain decision, commit with expected version 0 |
| `transitionFinding(deps, command)` | blank key, seen key, unknown finding, version mismatch, domain decision, commit |

## Outcomes

| Kind | Meaning |
|------|---------|
| `committed` | The store holds the new finding and event |
| `rejected` | The domain refused. Nothing changed |
| `version-conflict` | The caller read a stale version. Read the finding again and retry with its current version |
| `not-found` | No finding has that id |
| `invalid-command` | The idempotency key is blank |

A seen key returns the stored outcome and writes nothing. The store keeps only committed outcomes. A repeated refused request therefore reaches the domain again. Each repeated role denial records one more security event.

## Ports

| Port | Contract |
|------|----------|
| `FindingStore` | `get`, `events`, `outcomeFor`, and `commit`. `commit` checks the expected version, then writes finding, event, and outcome together |
| `Clock` | `now()` returns an ISO-8601 time |
| `IdGenerator` | `next()` returns a new finding id |
| `SecurityEventSink` | `record(event)` stores one `denied-transition` event |

## Demo

`pnpm demo` prints one JSON line per event and exits 0. On the first failed step it prints `{"error": outcome}` and exits 1.
