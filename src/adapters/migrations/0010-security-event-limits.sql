ALTER TABLE security_events ADD COLUMN subject text;

CREATE INDEX security_events_subject_occurred_at ON security_events (subject, occurred_at);
