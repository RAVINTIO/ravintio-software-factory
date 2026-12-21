---
title: "Discovery - 0000004-browser-evidence-capture"
summary: "Raw discovery-pass findings: what the orchestrator knew before coaching began."
---
# Discovery - 0000004-browser-evidence-capture

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `plan/_archive/0000003-coverage-catalogue-2026-12-21/ exists` |
| Git pre-flight | `branch claude/quirky-heisenberg-5v65x3 reset to origin/main c75d7b2 after PR #3 merged` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.3.0`. Next minor: `0.4.0`.
- Prior features: rows 1 to 3 shipped the workflow core, PostgreSQL stores, leases, and the coverage catalogue with `isHostAllowed` and `selectNextCoverage`.
- Constraining ADRs: ADR-0002 toolchain, ADR-0004 application owns workflow data, ADR-0006 plain SQL migrations, ADR-0007 adapters component, ADR-0009 catalogue format.
- Brief 5.2 asks for isolated Playwright runs that capture console errors, failed requests, screenshots, and a bounded network log as structured observations.
- Brief 10 asks for host limits, redaction before storage, and resource limits on runtime and evidence size. Brief 11 asks for content hashes of artefacts.
- Brief 7 names S3-compatible storage for artefacts. No object store runs in this container or in CI.
- npm: `playwright` 1.66.1 is the latest release. The container holds Chromium build 1243 at `/opt/pw-browsers`, which runs under Playwright 1.66.1 in a local check.
- A Playwright context route can serve fixture pages for HTTPS hosts with no network, so tests keep the real host check.
