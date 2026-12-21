---
title: "ADR 0017: Triage policy v1 promotes repeated defects only"
summary: "A pure, versioned policy sets severity by category and promotes on repeated sightings, and every decision keeps its reason."
status: "proposed"
component: "domain"
version: "0.5.0"
---
# ADR-0017 - Triage policy v1 promotes repeated defects only

**Feature:** 0000005-triage-and-deduplication
**Component:** domain
**Decided by:** agent
**Date:** 2026-12-21T10:45:23Z

## Context

The north star asks for conservative promotion with explicit reasons. Brief section 5.3 asks triage to classify, promote only past explicit thresholds, and refuse to infer intent from missing information.

## Decision

- Severity comes from the signal category alone. A page crash is critical. Navigation failures, page errors, and server errors are high. The rest are medium.
- Critical and high signals promote at 2 sightings. Medium signals promote at 3 sightings on a journey with medium or high traffic.
- An unknown entry or an empty message rejects. Every other signal defers.
- Each decision stores `triage-policy/v1`, its reason, and its classification.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Promote critical signals on first sight | Faster fixes | One flaky run can start a fix | The north star asks for conservative promotion |
| A weighted score | Finer ranking | Harder to explain | A table of thresholds explains each decision |

## Consequences

**Positive:**
- A reviewer can read why each finding moved.

**Negative:**
- A real defect seen once waits in Triaging until it repeats.
