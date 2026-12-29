-- CyberSMA Autos Shared D1 initial migration (prefix: autos_)
-- Strictly follows CyberSMA Shared D1 Standard (cybersma-saas-shared).

CREATE TABLE IF NOT EXISTS autos_workspace_settings (
  workspace_id TEXT PRIMARY KEY,
  workspace_slug TEXT NOT NULL DEFAULT '',
  lifecycle_status TEXT NOT NULL DEFAULT 'active',
  site_title TEXT NOT NULL DEFAULT 'CyberSMA Autos',
  next_seq INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS autos_idx_ws_slug
  ON autos_workspace_settings (workspace_slug);

CREATE TABLE IF NOT EXISTS autos_users (
  workspace_id TEXT NOT NULL,
  id TEXT NOT NULL,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  workspace_role TEXT NOT NULL DEFAULT 'viewer',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (workspace_id, id),
  UNIQUE (workspace_id, email)
);

CREATE INDEX IF NOT EXISTS autos_idx_users_ws
  ON autos_users (workspace_id, email);

CREATE TABLE IF NOT EXISTS autos_connections (
  workspace_id TEXT NOT NULL,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('slack', 'telegram', 'discord', 'http', 'n8n')),
  config_encrypted TEXT NOT NULL,
  config_iv TEXT NOT NULL,
  created_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (workspace_id, id)
);

CREATE INDEX IF NOT EXISTS autos_idx_connections_ws
  ON autos_connections (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS autos_flows (
  workspace_id TEXT NOT NULL,
  id TEXT NOT NULL,
  flow_code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
  trigger_type TEXT NOT NULL DEFAULT 'manual',
  trigger_config_json TEXT NOT NULL DEFAULT '{}',
  webhook_token_hash TEXT NOT NULL DEFAULT '',
  steps_json TEXT NOT NULL DEFAULT '[]',
  run_count INTEGER NOT NULL DEFAULT 0,
  last_run_at INTEGER,
  last_status TEXT,
  created_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (workspace_id, id),
  UNIQUE (workspace_id, flow_code)
);

CREATE INDEX IF NOT EXISTS autos_idx_flows_ws_trigger
  ON autos_flows (workspace_id, trigger_type, enabled);

CREATE TABLE IF NOT EXISTS autos_runs (
  workspace_id TEXT NOT NULL,
  id TEXT NOT NULL,
  flow_id TEXT NOT NULL,
  flow_name TEXT NOT NULL DEFAULT '',
  trigger_source TEXT NOT NULL DEFAULT 'manual',
  status TEXT NOT NULL CHECK (status IN ('success', 'failed', 'skipped')),
  duration_ms INTEGER NOT NULL DEFAULT 0,
  steps_executed INTEGER NOT NULL DEFAULT 0,
  trigger_payload_json TEXT NOT NULL DEFAULT '{}',
  steps_log_json TEXT NOT NULL DEFAULT '[]',
  error_message TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  PRIMARY KEY (workspace_id, id)
);

CREATE INDEX IF NOT EXISTS autos_idx_runs_ws_created
  ON autos_runs (workspace_id, created_at DESC);
