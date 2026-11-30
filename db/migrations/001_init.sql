CREATE TABLE IF NOT EXISTS narratives (
  report_id text PRIMARY KEY,
  narrative jsonb NOT NULL,
  source text NOT NULL,
  note text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS drafts (
  id text PRIMARY KEY,
  channel text NOT NULL,
  status text NOT NULL,
  subject text NOT NULL,
  body text NOT NULL,
  report_id text NOT NULL,
  result_note text,
  created_at timestamptz NOT NULL,
  resolved_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS drafts_one_pending
  ON drafts (report_id, channel)
  WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS audit_log (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  actor text NOT NULL,
  action text NOT NULL,
  target text,
  detail text
);
