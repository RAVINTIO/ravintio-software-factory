# Migration proposal: finding signals and triage

**Component:** application (data owner, ADR-0004)
**Feature:** 0000005-triage-and-deduplication
**Kind:** additive. It creates four tables and one index, and drops or renames nothing.
**Decision:** the agent approves it as additive (ADR-0015 and ADR-0016).

## Tables

| Migration | Table | Key | Columns |
|-----------|-------|-----|---------|
| 0004 | `finding_signals` | `finding_id` | `observation_id`, `entry_id`, `viewport`, `browser`, `category`, `message`, `url`, `recorded_at` |
| 0005 | `dedup_keys` | `dedup_key` | `primary_finding_id`, `first_seen_at` |
| 0005 | `dedup_sightings` | `dedup_key`, `observation_id` | `seen_at` |
| 0005 | `triage_decisions` | `seq`, with `id` unique | `finding_id`, `primary_finding_id`, `observation_id`, `dedup_key`, `decision`, `reason`, `policy_version`, `severity`, `confidence`, `reproducibility`, `customer_impact`, `owner`, `sightings`, `actor_id`, `correlation_id`, `decided_at` |

Index: `triage_decisions_finding` on `finding_id` and `decided_at`. The `seq` column keeps record order when two decisions share a time.

## Rollback

Each migration creates tables only. Rollback drops them. No production data exists.
