---
title: "Story Map - 0000004-browser-evidence-capture"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000004-browser-evidence-capture

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Protect evidence | Redact headers, URLs, and text | US-010 | REQ-011 |
| Protect evidence | Count each redaction | US-010 | REQ-011 |
| Keep evidence small | Bound lists, texts, and screenshots | US-011 | REQ-012 |
| Keep evidence small | Store artefacts by content hash | US-011 | REQ-012 |
| Keep evidence small | Store the observation in PostgreSQL | US-011 | REQ-012 |
| Run a journey | Open a fresh Chromium context at the entry's viewport | US-012 | REQ-013 |
| Run a journey | Block hosts outside the entry | US-012 | REQ-013 |
| Run a journey | Capture console, requests, page errors, and a screenshot | US-012 | REQ-013 |
| Run a journey | Select, run, and record in one discovery call | US-012 | REQ-013 |
| Run a journey | Click through the journey as a customer | none | gap: out of scope |

## Gaps

- Click through the journey as a customer: entries hold no interaction steps yet. A later row adds them with the accessibility checks.
