CREATE TABLE model_calls (
  id text PRIMARY KEY,
  prompt_id text NOT NULL,
  prompt_version text NOT NULL,
  provider text NOT NULL,
  model_id text NOT NULL,
  actor_id text NOT NULL,
  role text NOT NULL,
  correlation_id text NOT NULL,
  started_at timestamptz NOT NULL,
  latency_ms integer NOT NULL,
  input_digest text NOT NULL,
  redactions integer NOT NULL,
  input_tokens integer NOT NULL,
  output_tokens integer NOT NULL,
  estimated_cost_usd numeric(14,6) NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('accepted', 'refused', 'rejected', 'failed', 'denied')),
  reason text,
  failure_category text,
  output jsonb
);

CREATE INDEX model_calls_correlation ON model_calls (correlation_id, started_at);
