-- Venefit custom trainer exercises and reusable program templates (PR 4)

ALTER TABLE exercises ADD COLUMN trainer_id TEXT DEFAULT NULL;
ALTER TABLE exercises ADD COLUMN video_url TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_exercises_trainer ON exercises(trainer_id);

CREATE TABLE IF NOT EXISTS program_templates (
  id TEXT PRIMARY KEY,
  trainer_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  selected_days_json TEXT NOT NULL DEFAULT '[]',
  day_configs_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (trainer_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_program_templates_trainer ON program_templates(trainer_id, created_at DESC);
