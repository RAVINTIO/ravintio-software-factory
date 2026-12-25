CREATE TABLE worker_controls (
  worker_id text PRIMARY KEY,
  state text NOT NULL CHECK (state IN ('running', 'paused', 'draining', 'revoked')),
  version integer NOT NULL,
  updated_at timestamptz NOT NULL
);

CREATE TABLE worker_control_events (
  id text PRIMARY KEY,
  seq bigint GENERATED ALWAYS AS IDENTITY,
  worker_id text NOT NULL,
  command text NOT NULL CHECK (command IN ('pause', 'resume', 'drain', 'revoke')),
  from_state text NOT NULL CHECK (from_state IN ('running', 'paused', 'draining', 'revoked')),
  to_state text NOT NULL CHECK (to_state IN ('running', 'paused', 'draining', 'revoked')),
  actor_id text NOT NULL,
  role text NOT NULL,
  reason text NOT NULL,
  correlation_id text NOT NULL,
  occurred_at timestamptz NOT NULL
);

CREATE INDEX worker_control_events_worker ON worker_control_events (worker_id, seq);

CREATE TABLE worker_checkpoints (
  id text PRIMARY KEY,
  seq bigint GENERATED ALWAYS AS IDENTITY,
  worker_id text NOT NULL,
  step_kind text NOT NULL CHECK (step_kind IN ('discovery', 'triage', 'fix')),
  step jsonb NOT NULL,
  replay_of text REFERENCES worker_checkpoints(id),
  correlation_id text NOT NULL,
  started_at timestamptz NOT NULL,
  finished_at timestamptz,
  status text NOT NULL CHECK (status IN ('started', 'finished', 'failed')),
  outcome_kind text,
  error_type text
);

CREATE INDEX worker_checkpoints_worker ON worker_checkpoints (worker_id, seq);
