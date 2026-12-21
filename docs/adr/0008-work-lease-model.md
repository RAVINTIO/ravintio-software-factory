---
title: "ADR 0008: Work leases with expiry and compare-and-swap tokens"
summary: "A lease grants one holder a finding until an expiry, and stores change it only with the token they read."
status: "accepted"
component: "domain"
version: "0.2.0"
---
# ADR-0008 - Work leases with expiry and compare-and-swap tokens

**Feature:** 0000002-durable-workflow-store
**Component:** domain
**Decided by:** agent
**Date:** 2026-12-21T08:55:50Z

## Context

Brief section 5.4 says a fixer claims one promoted finding through a lease. Section 6 asks for lease expiry so a crashed worker loses no work.

## Decision

- A lease holds findingId, holder, token, acquiredAt, and expiresAt. It is live while expiresAt is later than now.
- A live lease renews for its holder and keeps its token. Another holder gets `held`.
- An expired lease goes to the next requester with a new token.
- A ttl is a whole number from 1 to 3600 seconds.
- Stores write a lease only when the stored token equals the token read before, or when no row exists.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Row locks held for the whole fix | No expiry logic | A crash holds a connection and a lock | Fix work runs for minutes |
| Lease state inside the finding | One row | Mixes claim and workflow state | Leases change far more often than states |

## Consequences

**Positive:**
- A crashed worker's claim ends at its expiry with no manual step.

**Negative:**
- Workers must renew before expiry.

**Risks:**
- Clock skew between workers shifts expiry. All lease times come from the application clock port.
