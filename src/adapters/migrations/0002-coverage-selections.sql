CREATE TABLE coverage_selections (
  id text PRIMARY KEY,
  entry_id text NOT NULL,
  viewport text NOT NULL,
  browser text NOT NULL,
  catalogue_version integer NOT NULL CHECK (catalogue_version >= 1),
  score integer NOT NULL,
  rationale jsonb NOT NULL,
  correlation_id text NOT NULL,
  selected_at timestamptz NOT NULL
);

CREATE INDEX coverage_selections_latest ON coverage_selections (entry_id, viewport, browser, selected_at DESC);
