---
title: "Risk Register - fix check sandbox"
summary: "Technical, operational, and security risks with their mitigations."
status: "active"
version: "0.13.0"
---
# Risk Register - fix check sandbox

**Feature:** 0000011-fix-check-sandbox
**Version:** 0.13.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-060 | operational | A target check needs the network to install packages, so it fails in the sandbox | high | medium | The runbook names pre-installed dependencies and an offline store | open |
| R-061 | technical | The process limit counts every process of the user, so a busy user hits it early | medium | low | The limit is an option. CI runs the sandbox with the default | open |
| R-062 | security | The check can read world-readable host files | medium | medium | The runbook asks for a dedicated host. A read-only view is out of scope | open |
| R-063 | operational | A host restricts user namespaces, so every check fails | medium | medium | The probe names the reason, and the runbook gives the fix. The finding stays InProgress | open |
| R-064 | security | A root worker with a wrong `runAs` gives the check a privileged user | low | high | `runAs` must be a positive user id, so 0 fails | open |
| R-065 | technical | The owner change of a large clone slows each check | medium | low | It runs only for a root worker. The runbook prefers a non-root worker | open |

## Assumptions

| ID | Assumption | Likelihood wrong | Impact if wrong |
|----|-----------|------------------|-----------------|
| A-011 | The CI runner allows user namespaces once the AppArmor key is 0 | low | The sandbox cases fail in CI |
