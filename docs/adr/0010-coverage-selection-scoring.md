---
title: "ADR 0010: Score coverage combinations by priority and staleness"
summary: "Selection picks the live combination with the most priority points plus hours since its last run."
status: "proposed"
component: "domain"
version: "0.3.0"
---
# ADR-0010 - Score coverage combinations by priority and staleness

**Feature:** 0000003-coverage-catalogue
**Component:** domain
**Decided by:** agent
**Date:** 2026-12-21T09:22:33Z

## Context

Brief section 5.2 asks discovery to select an approved item and record why. Section 5.1 gives each entry risk, traffic, and business priority. Random exploration must not be the only strategy.

## Decision

- Each entry, viewport, and browser forms one combination.
- Low, medium, and high count 1, 2, and 3. Priority points are 10 times the sum of the risk, traffic, and business levels.
- Staleness is the whole hours since the latest selection, capped at 168. A combination that never ran gets 168.
- The score is priority points plus staleness.
- Ties break by entry id, viewport, and browser in ascending order, so the rule stays deterministic.
- An entry past its review date never runs, and the rationale lists it.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Weighted random choice | Spreads runs | Not reproducible in tests | The brief asks for a recorded, explainable choice |
| Round robin | Fair rotation | Ignores priority | High-risk journeys need more runs |

## Consequences

**Positive:**
- A high-priority combination runs first. Staleness lifts a neglected combination by up to 168 points.

**Negative:**
- The weights need review once traffic data arrives in brief stage 6.
