CREATE TABLE observations (
  id text PRIMARY KEY,
  selection_id text NOT NULL,
  entry_id text NOT NULL,
  viewport text NOT NULL,
  browser text NOT NULL,
  catalogue_version integer NOT NULL CHECK (catalogue_version >= 1),
  start_url text NOT NULL,
  outcome text NOT NULL,
  started_at timestamptz NOT NULL,
  finished_at timestamptz NOT NULL,
  environment jsonb NOT NULL,
  evidence jsonb NOT NULL,
  artefacts jsonb NOT NULL,
  redactions integer NOT NULL CHECK (redactions >= 0),
  dropped jsonb NOT NULL,
  correlation_id text NOT NULL,
  CHECK (finished_at >= started_at)
);
CREATE INDEX observations_recent ON observations (started_at DESC, id DESC);
