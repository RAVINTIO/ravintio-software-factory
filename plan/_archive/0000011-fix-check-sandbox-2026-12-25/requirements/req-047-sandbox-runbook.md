---
title: "Requirement: REQ-047 - sandbox-runbook"
summary: "A runbook covers sandbox set-up, the probe, and each failure, with a docs manifest for runbooks."
status: "active"
version: "0.13.0"
---
# Requirement: REQ-047 - sandbox-runbook

**Feature:** 0000011-fix-check-sandbox
**Source:** US-046
**Priority:** must-have

## User Story

As an operator, I rely on a runbook for the sandbox, so I can set up a host and read a sandbox failure.

## Functional Requirements

- New doc `docs/runbooks/fix-check-sandbox.md` with these sections: `Set-up`, `Probe`, `Failures`, and `Limits`.
- `Set-up` names util-linux, the AppArmor key, a dedicated host, and `runAs` for a root worker.
- `Probe` shows how to run `probeCheckSandbox` and read its reason.
- `Failures` covers the root refusal, a refused namespace, a missing tool, a hit limit, and a check that needs the network.
- `Limits` lists each default and its option.
- New manifest `docs/manifest/runbooks.yml` for the folder, and a line for it in `docs/manifest/README.md`.
- Backlog 0000017: each row 8 deferral in component docs, component manifests, and ADR-0013 points at a current row, or reads as shipped.

## Acceptance Criteria

- [ ] AC-1: the runbook holds its sections
  - Given `docs/runbooks/fix-check-sandbox.md`
  - When `docs-check` reads it with its manifest
  - Then it passes, and each of the four sections exists
- [ ] AC-2: the runbook covers each failure
  - Given the `Failures` section
  - When a reader looks for each error text of REQ-044 and REQ-045
  - Then each one appears with its cause and its fix
- [ ] AC-3: no stale row 8 deferral remains
  - Given the component docs, the component manifests, and ADR-0013
  - When a search looks for `row 8`
  - Then no deferral names row 8
