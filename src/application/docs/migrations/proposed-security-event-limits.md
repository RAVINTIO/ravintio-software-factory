---
title: "Migration proposal: security event subject and wider kind check"
summary: "Adds a nullable subject column with an index, and widens the kind check by one kind. Additive in effect."
status: "proposed"
---
# Migration proposal: security event subject and wider kind check

**Feature:** 0000015-denial-limits-and-ci-pins
**Migration:** `src/adapters/migrations/0010-security-event-limits.sql`
**Decision:** ADR-0032 and ADR-0033, decided by the agent because the change keeps every column and row

## Change

- Add the nullable column `subject text` to `security_events`.
- Add the index `security_events_subject_occurred_at` on `(subject, occurred_at)`.
- Replace `security_events_kind_check` in one `ALTER TABLE` with a check over the five old kinds and `denied-security-prune`.

## Impact

- No column or table goes, and no column changes its name or type.
- Every stored row passes the new check, because it allows every old kind.
- Old rows hold a null subject and fall outside every count.
- Rollback: a later migration can drop the index and restore the five-kind check once no `denied-security-prune` row exists. Dropping the nullable column needs human approval.
