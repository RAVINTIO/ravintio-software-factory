---
title: "ADR 0014: Redact and bound evidence before it reaches any store"
summary: "Pure domain rules redact and bound raw journeys, and an additive observations table holds the result."
status: "accepted"
component: "application"
version: "0.4.0"
---
# ADR-0014 - Redact and bound evidence before it reaches any store

**Feature:** 0000004-browser-evidence-capture
**Component:** application
**Decided by:** agent
**Date:** 2026-12-21T09:58:45Z

## Context

Brief section 10 asks for redaction of tokens, cookies, credentials, and personal data before storage, and limits on evidence size. Section 9 asks for deterministic code for redaction.

## Decision

- Redaction and bounds are pure domain rules. The domain mutation gate of 90 covers them.
- `recordObservation` applies both before any store call. No adapter sees raw evidence.
- Migration 0003 adds an `observations` table owned by application. It is additive, so the agent decides it here.
- Bounds keep the first items of each list and the first characters of each text. They drop an oversized screenshot whole.
- The observation counts the items and screenshots that the bounds dropped.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Redact inside each adapter | Close to the write | Every new adapter must repeat it | One rule set before the port is safer |
| Model-based redaction | Finds more personal data | Not deterministic | Brief section 9 asks for deterministic redaction |

## Consequences

**Positive:**
- A new store cannot skip redaction.

**Negative:**
- The rules match known patterns only. A new secret form needs a new rule.
