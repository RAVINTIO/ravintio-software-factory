CREATE TABLE findings (
  id text PRIMARY KEY,
  state text NOT NULL,
  version integer NOT NULL CHECK (version >= 1),
  created_at timestamptz NOT NULL
);

CREATE TABLE transition_events (
  finding_id text NOT NULL REFERENCES findings (id),
  sequence integer NOT NULL,
  actor_id text NOT NULL,
  role text NOT NULL,
  occurred_at timestamptz NOT NULL,
  correlation_id text NOT NULL,
  from_state text,
  to_state text NOT NULL,
  reason text NOT NULL,
  policy_decision text NOT NULL,
  evidence_refs jsonb NOT NULL,
  model jsonb,
  PRIMARY KEY (finding_id, sequence)
);

CREATE TABLE idempotency_records (
  key text PRIMARY KEY,
  outcome jsonb NOT NULL,
  recorded_at timestamptz NOT NULL
);

CREATE TABLE work_leases (
  finding_id text PRIMARY KEY,
  holder text NOT NULL,
  token text NOT NULL,
  acquired_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL
);
