CREATE TABLE security_events (
  seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN (
    'denied-worker-control', 'denied-transition', 'blocked-request', 'denied-model-call', 'denied-checkpoint-prune'
  )),
  occurred_at timestamptz NOT NULL,
  correlation_id text NOT NULL,
  event jsonb NOT NULL
);

CREATE INDEX security_events_occurred_at ON security_events (occurred_at);
