-- Body measurements and dated progress photos
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS body_measurements (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  date TEXT NOT NULL,
  weight REAL,
  weight_unit TEXT NOT NULL DEFAULT 'kg',
  body_fat_pct REAL,
  neck REAL,
  shoulders REAL,
  chest REAL,
  waist REAL,
  hips REAL,
  left_arm REAL,
  right_arm REAL,
  left_thigh REAL,
  right_thigh REAL,
  left_calf REAL,
  right_calf REAL,
  length_unit TEXT NOT NULL DEFAULT 'cm',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_measurements_client_date ON body_measurements(client_id, date DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS progress_photos (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  date TEXT NOT NULL,
  angle TEXT NOT NULL DEFAULT 'front',
  r2_key TEXT NOT NULL,
  content_type TEXT NOT NULL DEFAULT 'image/webp',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_photos_client_date ON progress_photos(client_id, date DESC, created_at DESC);
