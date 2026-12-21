---
title: "Risk Register - coverage-catalogue"
summary: "Technical, operational, and security risks with their mitigations."
status: "active"
version: "0.3.0"
---
# Risk Register - coverage-catalogue

**Feature:** 0000003-coverage-catalogue
**Version:** 0.3.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | security | A catalogue lists a production host by mistake | medium | high | Exact host match, HTTPS only, and a review date that stops stale entries | open |
| R-002 | security | A credential lands in the catalogue | low | high | `accountRef` accepts only an `UPPER_SNAKE` reference name | open |
| R-003 | security | A URL with embedded credentials or a look-alike host passes the host check | low | high | `isHostAllowed` parses with `URL`, refuses user info, and compares the exact hostname | open |
| R-004 | technical | The `latest` query returns many rows as selections grow | medium | low | `DISTINCT ON` over an index on the combination and time | open |
| R-005 | technical | Whole-hour staleness lets two close runs pick one combination | medium | low | Assumption A-001. Schedules run hourly or slower | open |
