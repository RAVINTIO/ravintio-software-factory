---
title: "Risk Register - denial limits and CI pins"
summary: "Technical, operational, and security risks with their mitigations."
status: "active"
version: "0.11.0"
---
# Risk Register - denial limits and CI pins

**Feature:** 0000015-denial-limits-and-ci-pins
**Version:** 0.11.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-045 | security | A hostile page fills `security_events` with blocked requests | high | medium | The limit stores at most 100 events for each journey entry in 60 minutes | open |
| R-046 | security | A flood hides a real attack in the suppressed count | medium | medium | The first 100 events stay stored, and the counter shows the size of the flood | open |
| R-047 | security | An operator prunes the trail of a recent incident | low | high | The 90-day floor, and the prune needs a listed operator | open |
| R-048 | technical | Concurrent events for one subject each pass the count | medium | low | The overshoot equals the events in flight. A test pins the limit for serial writes | open |
| R-049 | technical | The kind check replacement fails on a stored row | low | medium | The new check allows every old kind. The migration test runs on PostgreSQL | open |
| R-050 | security | A replaced gitleaks archive runs in CI | low | high | CI checks the archive against the SHA-256 from the release checksums file | open |
| R-051 | operational | The weekly campaign fails and nobody looks | medium | low | GitHub tells the person who last changed the schedule. Row 15 alert rules can watch the run | open |
| R-052 | compliance | gitleaks `v8.30.1` falls behind the current release | medium | low | Assumption A-009. A later row bumps the pin with a new checksum | open |
