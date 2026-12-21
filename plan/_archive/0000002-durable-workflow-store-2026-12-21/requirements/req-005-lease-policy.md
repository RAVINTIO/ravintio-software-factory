---
title: "Requirement: REQ-005 - lease-policy"
summary: "A pure rule that grants, renews, or refuses a work lease on one finding."
status: "active"
version: "0.2.0"
---
# Requirement: REQ-005 - lease-policy

**Feature:** 0000002-durable-workflow-store
**Source:** US-004
**Priority:** must-have

## User Story

As a workflow owner, I rely on a pure lease rule, so that only one worker holds a finding at a time.

## Functional Requirements
- `src/domain` exports `Lease` with `findingId`, `holder`, `token`, `acquiredAt`, and `expiresAt` as ISO-8601 strings.
- `decideLease(existing, request)` is pure. The request holds `findingId`, `holder`, `ttlSeconds`, `now`, and a fresh `token`.
- A blank holder gives `rejected` with `missing-holder`. A ttl that is not an integer from 1 to `MAX_LEASE_SECONDS` (3600) gives `rejected` with `invalid-ttl`.
- With no lease, or an expired lease, the rule grants a new lease with the request token, `acquiredAt` = now, and `expiresAt` = now plus ttl.
- A live lease of the same holder renews. It keeps its token and `acquiredAt` and moves `expiresAt` to now plus ttl.
- A live lease of another holder gives `held` with that holder and its expiry.
- A lease is live while `expiresAt` is later than now. `isLeaseLive(lease, now)` exposes the check.
- Granted leases are frozen.

## Acceptance Criteria
- [ ] AC-1: free and expired leases go to the requester
  - Given no lease, or a lease whose expiry equals or precedes now
  - When a valid request arrives
  - Then the rule grants a lease with the request token, now, and now plus ttl
- [ ] AC-2: a live lease stays with its holder
  - Given a live lease of holder A
  - When holder A asks again, and when holder B asks
  - Then A gets a renewal with the same token, and B gets `held` with A and the old expiry
- [ ] AC-3: invalid requests fail with a named reason
  - Given any lease state
  - When the holder is blank or the ttl is 0, 3601, or not an integer
  - Then the rule returns `rejected` with `missing-holder` or `invalid-ttl`

## Dependencies
- None
