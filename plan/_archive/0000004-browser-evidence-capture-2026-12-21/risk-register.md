---
title: "Risk Register - browser-evidence-capture"
summary: "Technical, operational, and security risks with their mitigations."
status: "active"
version: "0.4.0"
---
# Risk Register - browser-evidence-capture

**Feature:** 0000004-browser-evidence-capture
**Version:** 0.4.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | security | A secret escapes redaction in a form the rules miss | medium | high | Redaction runs on every text and URL field. Mutation tests target each rule | open |
| R-002 | security | A page reaches a host outside the entry | medium | high | A context route aborts the request and records a security event | open |
| R-003 | security | A crafted digest reads a file outside the evidence folder | low | high | `FileEvidenceStore.get` accepts only 64 lowercase hex characters | open |
| R-004 | operational | Evidence fills the disk | medium | medium | Evidence bounds per run. Retention waits for row 8 | open |
| R-005 | technical | Local Chromium 1243 differs from the CI build | low | medium | CI installs the matching build and runs the same tests | open |
| R-006 | technical | A hung page holds a worker | medium | medium | A 30-second timeout closes the browser | open |
| R-007 | technical | Assumption A-002: staging sites serve HTTPS on the first allowed host | medium | low | A later catalogue field can name the scheme | open |
