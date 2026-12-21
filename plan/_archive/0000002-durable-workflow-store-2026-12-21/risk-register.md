---
title: "Risk Register - durable-workflow-store"
summary: "Technical, operational, and security risks with their mitigations."
status: "active"
version: "0.2.0"
---
# Risk Register - durable-workflow-store

**Feature:** 0000002-durable-workflow-store
**Version:** 0.2.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | technical | The PostgreSQL suite skips without a database, so CI could pass with no database test | medium | high | `REQUIRE_DATABASE=1` in CI makes a guard test fail | open |
| R-002 | technical | Two commits of one version both succeed under a race | low | high | Version guard in the `UPDATE` and a concurrency test with 10 commits | open |
| R-003 | security | SQL built from strings allows injection | low | high | Parameterised queries only. Review in P3 | open |
| R-004 | operational | A migration runs twice at once from two workers | medium | medium | `pg_advisory_lock` around `migrate` | open |
| R-005 | technical | SQL tested on PostgreSQL 16 differs on 19 | low | medium | CI runs on `postgres:19` | open |
| R-006 | technical | Clock skew between workers changes lease expiry | medium | medium | Lease times come from the application clock. Row 8 reviews clock sources | open |

## Assumptions Logged as Risks

| ID | Assumption | Impact if Wrong | Status |
|----|-----------|----------------|--------|
| A-001 | SQL that runs on PostgreSQL 16 runs on 19 | CI fails and the SQL needs a change | open |
