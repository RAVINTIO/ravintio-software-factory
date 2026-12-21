---
title: "ADR 0011: Store coverage selections in an additive table owned by application"
summary: "Selections go to a new coverage_selections table through a port, which the application component owns."
status: "proposed"
component: "application"
version: "0.3.0"
---
# ADR-0011 - Store coverage selections in an additive table owned by application

**Feature:** 0000003-coverage-catalogue
**Component:** application
**Decided by:** agent
**Date:** 2026-12-21T09:22:33Z

## Context

Brief section 11 models the coverage item and version. Rotation needs the latest selection of each combination after a restart. CLAUDE.md lets the agent decide an additive schema change and record it in an ADR.

## Decision

- The application component owns coverage selections, as ADR-0004 sets for workflow data.
- Migration 0002 adds the `coverage_selections` table and an index on the combination and time. It changes no existing table.
- The `CoverageSelectionStore` port returns only the latest selection of each combination.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Keep only one row per combination | Smaller table | Loses the selection history that audit needs | Brief section 7 asks for an audit trail |
| A new owning component | Separate data | One more component for one table | Selections are workflow data |

## Consequences

**Positive:**
- The schema change is additive, so it needs no human approval.

**Negative:**
- The table grows by one row per run. No retention rule trims it.
