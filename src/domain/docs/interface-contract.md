# Domain - interface contract

Import from `@ravintio/domain`.

| Export | Kind | Contract |
|--------|------|----------|
| `FINDING_STATES`, `ROLES` | constant | Frozen lists of the ten states and four roles |
| `POLICY_DECISION` | constant | `transition-table/v1`, stamped on every event |
| `TRANSITIONS` | constant | Frozen list of 11 `TransitionRule` rows |
| `createCandidate(request)` | function | Returns `accepted` with a finding at version 1 and event sequence 1, or `rejected` |
| `decideTransition(finding, request)` | function | Returns `accepted` with version plus 1, or `rejected`. Never changes its input |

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
