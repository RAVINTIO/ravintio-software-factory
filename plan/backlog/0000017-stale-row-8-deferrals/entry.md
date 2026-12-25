---
title: "Backlog Entry: 0000017 - stale row 8 deferrals"
summary: "A discovered-but-out-of-scope item deferred for pickup at a future discovery run."
status: "open"
priority: "low"
theme: "docs-accuracy"
---
# Backlog Entry: 0000017 - stale row 8 deferrals

**Source feature:** 0000015-denial-limits-and-ci-pins

**Source phase:** P2

**Deferral source:** discovered mid-flight

**Date filed:** 2026-12-25

---

## Problem

Component docs still defer work to roadmap row 8, which shipped worker controls and telemetry. The items are evidence retention, pool tuning, a scheduled triage loop, and model call traces. The files are `src/adapters/docs/scope.md`, `src/adapters/docs/tech-debt.md`, `src/adapters/component.yml`, `src/application/docs/scope.md`, `src/application/docs/tech-debt.md`, `src/model-gateway/docs/scope.md`, and `src/model-gateway/component.yml`. ADR-0013 also names row 8 for the S3 adapter.

## Suggested Action

Check each item against the code. Mark the delivered ones, such as model call metrics, and point the rest at a current row or at this backlog.

## Why Deferred

The items predate this run, and each needs its own check against the code.
