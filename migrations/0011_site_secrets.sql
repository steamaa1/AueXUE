-- 仅服务端使用的私有配置（如 ChKSz API Key），不通过 /api/site-settings 公开下发
CREATE TABLE IF NOT EXISTS site_secrets (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
