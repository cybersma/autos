-- CyberSMA Autos Data Store migration (prefix: autos_)
-- Lightweight persistent key/value state store scoped per workspace_id for deduplication,
-- counters, and ID mappings across workflow runs.

CREATE TABLE IF NOT EXISTS autos_datastore (
  workspace_id TEXT NOT NULL,
  store_key TEXT NOT NULL,
  value_json TEXT NOT NULL DEFAULT 'null',
  expires_at INTEGER,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (workspace_id, store_key)
);

CREATE INDEX IF NOT EXISTS autos_idx_datastore_ws_exp
  ON autos_datastore (workspace_id, expires_at);
