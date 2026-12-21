# Domain - interface contract

Import from `@ravintio/domain`.

| Export | Kind | Contract |
|--------|------|----------|
| `FINDING_STATES`, `ROLES` | constant | Frozen lists of the ten states and four roles |
| `POLICY_DECISION` | constant | `transition-table/v1`, stamped on every event |
| `TRANSITIONS` | constant | Frozen list of 11 `TransitionRule` rows |
| `createCandidate(request)` | function | Returns `accepted` with a finding at version 1 and event sequence 1, or `rejected` |
| `decideTransition(finding, request)` | function | Returns `accepted` with version plus 1, or `rejected`. Never changes its input |
| `MAX_LEASE_SECONDS` | constant | 3600, the longest lease a request may ask for |
| `decideLease(existing, request)` | function | Returns `granted`, `held`, or `rejected`. See the lease rules below |
| `isLeaseLive(lease, now)` | function | True while `expiresAt` is later than `now` |
| `parseCatalogue(input)` | function | Returns `valid` with a frozen catalogue, or `invalid` with every error as a path and a code |
| `isHostAllowed(entry, url)` | function | True only for an HTTPS URL on a listed host with no user name or password |
| `selectCoverage(catalogue, latest, now)` | function | Returns `selected` with a frozen rationale, or `none` with `no-live-entries` |
| `MAX_STALENESS_HOURS` | constant | 168, the cap on staleness |
| `VIEWPORT_SIZES` | constant | Frozen pixel size of each viewport |
| `redactText(text)`, `redactUrl(url)`, `redactHeaders(headers)` | function | Return `{ value, redactions }`. See the redaction rules below |
| `boundEvidence(raw, limits)` | function | Cuts lists and texts to the limits and drops an oversized screenshot. The result lists what it dropped |
| `DEFAULT_EVIDENCE_LIMITS` | constant | 50 items per list, 2,048 characters per text, 2,000,000 screenshot bytes |
| `JOURNEY_OUTCOMES` | constant | `completed`, `timeout`, `navigation-failed`, `page-crashed`, and `unsupported-browser` |

## Rejection order

1. `missing-actor`: blank actor id.
2. `missing-correlation`: blank correlation id.
3. `missing-reason`: blank reason.
4. `unknown-transition`: the pair is not in `TRANSITIONS`.
5. `role-not-authorised`: the rule names another role.
6. `missing-evidence`: Ready or PrOpen with no evidence reference.

`createCandidate` runs checks 1 to 3, then requires the discovery role.

## Events

Each event holds `findingId`, `sequence`, `actorId`, `role`, `occurredAt`, `correlationId`, `fromState`, `toState`, `reason`, `policyDecision`, and `evidenceRefs`. It holds `model` only when the request carries one. The event, its evidence list, its model, and the returned finding are frozen.

## Lease rules

1. A blank holder gives `rejected` with `missing-holder`.
2. A ttl that is not an integer from 1 to 3600 gives `rejected` with `invalid-ttl`.
3. A live lease of another holder gives `held` with that holder and its expiry.
4. A live lease of the same holder renews. It keeps its token and `acquiredAt`.
5. With no lease, or an expired one, the requester gets a new lease with the request token.

A granted lease is frozen.

## Selection rule

1. Entries whose `reviewBy` date has passed never run. The rationale lists them under `skippedForReview`.
2. Each live entry, viewport, and browser forms one combination.
3. Low, medium, and high count 1, 2, and 3. Priority points are 10 times the sum of the risk, traffic, and business levels.
4. Staleness is the whole hours since the latest selection, capped at 168. A combination that never ran gets 168.
5. The score is priority points plus staleness.
6. The highest score wins. Ties break by entry id, viewport, and browser in ascending order.

## Redaction rules

1. A listed credential header keeps its name. Its value becomes `[REDACTED]`.
2. A URL loses its user name and password.
3. A query or fragment value whose name holds a secret word becomes `[REDACTED]`.
4. Text loses bearer values, JWTs, and emails. The URL rule applies to each URL in the text.
5. Each removal adds 1 to `redactions`. No function changes its input.
