---
title: "Story Map - 0000006-model-gateway"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000006-model-gateway

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Define a prompt | Declare the prompt id, version, roles, output schema, refusal field, and limits | US-017 | REQ-018 |
| Check output | Parse the text and check it against the schema | US-017 | REQ-018 |
| Check output | Apply the refusal field and the confidence cap | US-017 | REQ-018 |
| Guard the request | Refuse a role outside the prompt allowlist | US-018 | REQ-019 |
| Guard the request | Redact the untrusted text and refuse it over the size limit | US-018 | REQ-019 |
| Estimate cost | Price the token counts from configuration | US-018 | REQ-019 |
| Call a model | Send the guarded request through the provider port and measure latency | US-019 | REQ-020 |
| Call a model | Record every call with its outcome and failure category | US-019 | REQ-020 |
| Call a model | List the calls of one correlation id | US-019 | REQ-020 |
| Use Claude | Map the SDK response and errors to the provider port | US-020 | REQ-021 |
| Use Claude | Cap spend per run or per day | none | gap: out of scope |

## Gaps

- Cap spend per run or per day: each call already caps output tokens and records its cost. Row 9 adds budgets.
