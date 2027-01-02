-- Venefit revocable read-only client share links (PR 5)

CREATE TABLE IF NOT EXISTS client_share_links (
  token TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  trainer_id TEXT NOT NULL,
  revoked_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
  FOREIGN KEY (trainer_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_client_share_links_client ON client_share_links(client_id, revoked_at);
