---
title: "Scope - fix check sandbox"
summary: "Defines explicit boundaries of what is in scope and out of scope."
status: "active"
version: "0.13.0"
---
# Scope - fix check sandbox

**Feature:** 0000011-fix-check-sandbox
**Version:** 0.13.0

## In Scope
- `sandboxCommand`, `probeCheckSandbox`, and the default limits in `check-sandbox.ts` (REQ-044).
- `runCheck` through the sandbox (REQ-044).
- The `runAs` user for a root worker, the clone owner change, and `safe.directory` for git (REQ-045).
- `REQUIRE_SANDBOX=1` and the AppArmor step in CI (REQ-046).
- The sandbox runbook, the runbooks manifest, and backlog 0000017 (REQ-047).

## Out of Scope
- A container runtime such as Docker, which needs a daemon.
- Network access for package installs, through an allowlist or a proxy.
- A memory limit through cgroups.
- A read-only view of the host file system inside the check.

## Deferred
- The probe at worker start: row 14. Until then an operator runs the probe by hand, as the runbook shows.
- The rest of the runbooks and the alert rules: row 15. Until then the sandbox runbook stands alone.
