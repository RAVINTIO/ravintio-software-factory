---
title: "ADR 0038: Triage resumes its own interrupted claim"
summary: "triageFinding runs again on a Triaging finding that holds its own claim outcome and no decision, so a crash after the claim loses no work."
status: "proposed"
component: "application"
version: "0.12.0"
---
# ADR-0038 - Triage resumes its own interrupted claim

**Feature:** 0000016-lint-and-resilience-tests
**Component:** application
**Decided by:** agent
**Date:** 2026-12-25T13:12:28Z

## Context

`triageFinding` moves a Candidate to Triaging, then records a decision on every path. The REQ-042 suite found that a crash between the two leaves the finding in Triaging with no decision. A replay then returns `not-candidate`, so the finding stays stuck. The brief says a crashed worker must recover without lost work or duplicates.

## Decision

- `triageFinding` resumes a Triaging finding when the store holds the outcome of `triage:claim:{findingId}` and no decision exists for it.
- The claim move reuses its idempotency key, so the resume writes no second claim event.
- A Triaging finding that another actor claimed, or that holds a decision, still gives `not-candidate`.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Leave the finding stuck for a human | No code change | Work stays lost until a human acts | It breaks the recovery aim |
| Record the decision before the claim | One write order | The decision would name a state that the finding never reached | Decisions follow state |
| Resume any Triaging finding with no decision | Shorter check | A manual claim by another actor would get taken over | The claim outcome shows triage owns it |

## Consequences

**Positive:**
- A replay after a crash ends with one decision and one claim event.

**Negative:**
- A crash after a Rejected, Duplicate, or Ready move still leaves that finding with no decision. The state is right, but the decision log misses one row.
- Two triage runs on one interrupted finding at the same moment can each record a decision. The work lease of the row 14 runtime guards this, as the application tech debt notes.
