CREATE TABLE finding_signals (
  finding_id text PRIMARY KEY,
  observation_id text NOT NULL,
  entry_id text NOT NULL,
  viewport text NOT NULL,
  browser text NOT NULL,
  category text NOT NULL,
  message text NOT NULL,
  url text NOT NULL,
  recorded_at timestamptz NOT NULL
);
