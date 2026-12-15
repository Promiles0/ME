-- Site settings (availability badge) and anonymous usage events for the admin page.
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT OR IGNORE INTO settings (key, value) VALUES ('available', '1'), ('status_note', 'Open to work · replies within 24h');

CREATE TABLE IF NOT EXISTS events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  kind       TEXT NOT NULL,          -- visit | case | preview | demo | cv | ask | book
  slug       TEXT,
  ip_hash    TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS events_kind_time_idx ON events (kind, created_at);
CREATE INDEX IF NOT EXISTS events_ip_time_idx ON events (ip_hash, kind, created_at);
