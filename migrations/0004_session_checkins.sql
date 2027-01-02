-- Venefit daily session readiness & fatigue check-ins (PR 2)

CREATE TABLE IF NOT EXISTS session_checkins (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  date TEXT NOT NULL,
  sleep_score INTEGER,
  energy_score INTEGER,
  soreness_score INTEGER,
  session_rpe INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(client_id, date),
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_session_checkins_client_date ON session_checkins(client_id, date DESC);
