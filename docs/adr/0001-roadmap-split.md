---
title: "ADR 0001: Roadmap split into nine vertical slices"
summary: "The agent splits the north star into nine features that follow the build brief delivery plan, with a walking skeleton first."
status: "accepted"
component: "roadmap"
version: "0.1.0"
---
# ADR-0001 - Roadmap split into nine vertical slices

**Feature:** roadmap
**Decided by:** agent
**Date:** 2026-12-21T08:15:13Z

## Context

The north star points to the build brief. Section 14 of the brief gives six delivery stages. The roadmap needs features that each ship one visible outcome.

## Decision

Split the goal into nine features in `plan/roadmap.md`:

1. A walking skeleton proves the state machine end to end with fakes.
2. Durable PostgreSQL state follows before any real worker.
3. Catalogue, evidence capture, triage, model gateway, and fixer follow the order of the workflow.
4. Operations and hardening close the definition of done.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Six rows, one per brief stage | Mirrors the brief | Stage 1 and stage 3 each hold several outcomes, so features grow large | Large features break the thin-slice rule |
| One row per package | Clear ownership | No row ships a visible outcome alone | Not vertical |
| Model gateway inside triage | Fewer rows | Triage and fixer both need it, and it carries its own security rules | A separate row keeps each PR small |

## Consequences

**Positive:**
- Each row ships a demonstrable outcome and stays reviewable.

**Negative:**
- Early rows use fakes that later rows replace.

**Risks:**
- Later findings may need the agent to split or reorder rows. The roadmap change log records each change.
