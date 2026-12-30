-- CyberSMA Autos Make.com-style multi-table Data Stores (prefix: autos_)
-- Shared D1 safe: strict autos_ prefix, scoped per workspace_id, zero dynamic CREATE TABLE, no PRAGMA.
-- Keeps autos_datastore (KV + TTL) intact for deduplication/counters and backwards compatibility.

CREATE TABLE IF NOT EXISTS autos_stores (
  workspace_id TEXT NOT NULL,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  columns_json TEXT NOT NULL DEFAULT '[]',
  created_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (workspace_id, id)
);

CREATE INDEX IF NOT EXISTS autos_idx_stores_ws
  ON autos_stores (workspace_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS autos_store_records (
  workspace_id TEXT NOT NULL,
  store_id TEXT NOT NULL,
  record_key TEXT NOT NULL,
  data_json TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (workspace_id, store_id, record_key)
);

CREATE INDEX IF NOT EXISTS autos_idx_store_records_ws_store
  ON autos_store_records (workspace_id, store_id, updated_at DESC);
