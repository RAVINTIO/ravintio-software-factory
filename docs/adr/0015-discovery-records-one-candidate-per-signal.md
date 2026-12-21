---
title: "ADR 0015: Discovery records one Candidate per signal"
summary: "runDiscovery turns each defect signal into a Candidate finding, and triage alone merges, rejects, defers, or promotes it."
status: "proposed"
component: "application"
version: "0.5.0"
---
# ADR-0015 - Discovery records one Candidate per signal

**Feature:** 0000005-triage-and-deduplication
**Component:** application
**Decided by:** agent
**Date:** 2026-12-21T10:45:23Z

## Context

The transition table lets only the discovery role create a Candidate. Only the triage role moves it on. Brief section 5.3 asks triage to link repeats to an existing finding. The north star asks for separate roles with separate authority.

## Decision

- `runDiscovery` extracts signals from each stored observation and records one Candidate per signal with role `discovery`.
- Each Candidate keeps a stored signal in a new `finding_signals` table, owned by application. Migration 0004 is additive, so the agent decides it here.
- Triage moves a repeat to Duplicate and names the primary finding in the reason. The primary keeps the sighting count.
- Extraction keeps at most 20 signals per observation and skips Chromium resource-load echoes.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Triage creates findings | No Duplicate findings | Triage would need the discovery role, or a new transition rule | It breaks role separation |
| One Candidate per observation | Fewer findings | One finding would hold several defects | A fixer needs one defect per finding |

## Consequences

**Positive:**
- The state machine stays as it is, and each role keeps its own moves.

**Negative:**
- Each repeat leaves a Duplicate finding in the store.
