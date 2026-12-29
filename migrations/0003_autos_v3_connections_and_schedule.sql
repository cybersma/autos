-- CyberSMA Autos v0.3.0 migration (prefix: autos_)
-- 1. Extend autos_connections.kind CHECK constraint to support teams, google_sheets, ai_gemini, ai_openai.
-- 2. Track last_scheduled_bucket on autos_flows for idempotent Cron scheduling.

CREATE TABLE IF NOT EXISTS autos_connections_v3 (
  workspace_id TEXT NOT NULL,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('slack', 'teams', 'telegram', 'discord', 'http', 'n8n', 'google_sheets', 'ai_gemini', 'ai_openai')),
  config_encrypted TEXT NOT NULL,
  config_iv TEXT NOT NULL,
  created_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (workspace_id, id)
);

INSERT INTO autos_connections_v3
  (workspace_id, id, name, kind, config_encrypted, config_iv, created_by, created_at, updated_at)
SELECT
  workspace_id, id, name, kind, config_encrypted, config_iv, created_by, created_at, updated_at
FROM autos_connections;

DROP TABLE autos_connections;
ALTER TABLE autos_connections_v3 RENAME TO autos_connections;

CREATE INDEX IF NOT EXISTS autos_idx_connections_ws
  ON autos_connections (workspace_id, created_at DESC);

ALTER TABLE autos_flows ADD COLUMN last_scheduled_bucket TEXT NOT NULL DEFAULT '';
