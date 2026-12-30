-- CyberSMA Autos v0.4.0 migration (prefix: autos_)
-- Persistent workspace-wide variables (injected into context.vars as {{vars.<KEY>}}).

CREATE TABLE IF NOT EXISTS autos_variables (
  workspace_id TEXT NOT NULL,
  var_key TEXT NOT NULL,
  var_value TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (workspace_id, var_key)
);

CREATE INDEX IF NOT EXISTS autos_idx_variables_ws
  ON autos_variables (workspace_id, updated_at DESC);
