ALTER TABLE security_events ADD COLUMN subject text;

CREATE INDEX security_events_subject_occurred_at ON security_events (subject, occurred_at);

ALTER TABLE security_events
  DROP CONSTRAINT security_events_kind_check,
  ADD CONSTRAINT security_events_kind_check CHECK (kind IN (
    'denied-worker-control', 'denied-transition', 'blocked-request', 'denied-model-call', 'denied-checkpoint-prune',
    'denied-security-prune'
  ));
