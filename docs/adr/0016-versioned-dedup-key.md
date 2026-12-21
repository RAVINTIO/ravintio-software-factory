---
title: "ADR 0016: A versioned deduplication key over normalised signals"
summary: "The domain builds a versioned key basis from the entry, category, route, and message, and application hashes it with SHA-256."
status: "accepted"
component: "domain"
version: "0.5.0"
---
# ADR-0016 - A versioned deduplication key over normalised signals

**Feature:** 0000005-triage-and-deduplication
**Component:** domain
**Decided by:** agent
**Date:** 2026-12-21T10:45:23Z

## Context

Brief section 5.3 asks for a deterministic deduplication key. Section 12 sets a mutation score of 90 for deduplication logic. The domain imports nothing, so it cannot call `node:crypto`.

## Decision

- The domain normalises the route and the message, then builds the basis `dedup/v1|{entryId}|{category}|{route}|{message}`.
- Application hashes the basis with SHA-256 from `node:crypto`. The hex digest is the key.
- Viewport and browser stay out of the key, so one defect on two viewports merges.
- A rule change gets a new version prefix, so old and new keys never collide.
- Migration 0005 adds the key, sighting, and decision tables, owned by application. It is additive, so the agent decides it here.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A hash written in the domain | Key fully in the domain | A hand-written SHA-256 needs its own proof | `node:crypto` is the tested standard |
| Raw basis as the key | No hashing | Long keys hold message text | A fixed-length key indexes better |

## Consequences

**Positive:**
- The same defect gets the same key in every run and on every worker.

**Negative:**
- One shared defect on two journeys gets two keys.
