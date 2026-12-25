CREATE TABLE IF NOT EXISTS route_presets (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  label TEXT NOT NULL,
  vehicles INTEGER NOT NULL,
  deliveries INTEGER NOT NULL,
  dispatchers INTEGER NOT NULL,
  cycle TEXT NOT NULL CHECK (cycle IN ('annual', 'monthly')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_route_presets_owner_created ON route_presets (owner_user_id, created_at DESC);
