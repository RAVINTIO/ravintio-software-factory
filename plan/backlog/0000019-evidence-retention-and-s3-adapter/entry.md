---
title: "Backlog Entry: 0000019 - evidence retention and S3 adapter"
summary: "A discovered-but-out-of-scope item deferred for pickup at a future discovery run."
status: "open"
priority: "low"
theme: "evidence"
---
# Backlog Entry: 0000019 - evidence retention and S3 adapter

**Source feature:** 0000011-fix-check-sandbox

**Source phase:** P2

**Deferral source:** discovered mid-flight

**Date filed:** 2026-12-25

---

## Problem

Backlog 0000017 found two deferrals that named roadmap row 8, which shipped without them. ADR-0013 and the adapters docs defer a retention rule for stored evidence files and an S3-compatible evidence adapter. No current roadmap row holds either.

## Suggested Action

- Add a retention rule that removes evidence files that no finding links to after a set age, with an operator-only prune like the checkpoint prune.
- Add an S3-compatible `EvidenceStore` adapter behind the same port, tested against a local emulator.

## Why Deferred

The fix check sandbox run only pointed the stale deferrals at a home. Each item needs its own design.
