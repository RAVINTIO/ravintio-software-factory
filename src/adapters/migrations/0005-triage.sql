CREATE TABLE dedup_keys (
  dedup_key text PRIMARY KEY,
  primary_finding_id text NOT NULL,
  first_seen_at timestamptz NOT NULL
);

CREATE TABLE dedup_sightings (
  dedup_key text NOT NULL REFERENCES dedup_keys,
  observation_id text NOT NULL,
  seen_at timestamptz NOT NULL,
  PRIMARY KEY (dedup_key, observation_id)
);

CREATE TABLE triage_decisions (
  seq bigserial PRIMARY KEY,
  id text UNIQUE NOT NULL,
  finding_id text NOT NULL,
  primary_finding_id text,
  observation_id text NOT NULL,
  dedup_key text NOT NULL,
  decision text NOT NULL CHECK (decision IN ('promoted', 'deferred', 'merged', 'rejected')),
  reason text NOT NULL,
  policy_version text NOT NULL,
  severity text NOT NULL,
  confidence text NOT NULL,
  reproducibility text NOT NULL,
  customer_impact text,
  owner text,
  sightings integer NOT NULL,
  actor_id text NOT NULL,
  correlation_id text NOT NULL,
  decided_at timestamptz NOT NULL
);

CREATE INDEX triage_decisions_finding ON triage_decisions (finding_id, decided_at);
