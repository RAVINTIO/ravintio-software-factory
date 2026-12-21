---
title: "Requirement: REQ-011 - redaction-rules"
summary: "Pure rules that remove secrets and emails from headers, URLs, and text, and count each removal."
status: "active"
version: "0.4.0"
---
# Requirement: REQ-011 - redaction-rules

**Feature:** 0000004-browser-evidence-capture
**Source:** US-010
**Priority:** must-have

## User Story

As a security owner, I rely on pure redaction rules, so that no token, cookie, or email reaches storage.

## Functional Requirements
- `src/domain` exports `redactText`, `redactUrl`, and `redactHeaders`. Each returns `{ value, redactions }` and never mutates its input.
- The rules follow the redaction table in the design.
- `redactUrl` returns a text that fails to parse as a URL through `redactText`.
- `redactHeaders` keeps header names and redacts each listed header value. Other values pass through `redactText`.
- `redactText` applies the URL rule to each `http` or `https` URL inside the text.

## Acceptance Criteria
- [ ] AC-1: secrets in headers and URLs disappear
  - Given headers with `Authorization`, `Cookie`, and `X-Api-Key`, and a URL with `?token=abc&page=2` and user info
  - When the rules run
  - Then each secret value reads `[REDACTED]`, `page=2` stays, the user info is gone, and the count is 5
- [ ] AC-2: secrets in text disappear
  - Given text with a bearer token, a JWT, and an email
  - When `redactText` runs
  - Then the text holds `Bearer [REDACTED]`, `[REDACTED:jwt]`, and `[REDACTED:email]`, and the count is 3
- [ ] AC-3: clean input stays the same
  - Given text and headers with no secret
  - When the rules run
  - Then the output equals the input and the count is 0

## Dependencies
- None
