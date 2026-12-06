-- Venefit Cloudflare D1 (SQLite) initial schema
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  trainer_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  goal TEXT NOT NULL DEFAULT '',
  current_weight REAL NOT NULL DEFAULT 0,
  height REAL NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (trainer_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_clients_trainer ON clients(trainer_id);

CREATE TABLE IF NOT EXISTS exercises (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  primary_muscle TEXT NOT NULL DEFAULT '',
  muscle_groups TEXT NOT NULL DEFAULT '[]',
  modality TEXT NOT NULL DEFAULT '',
  equipment TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_exercises_primary ON exercises(primary_muscle);
CREATE INDEX IF NOT EXISTS idx_exercises_modality ON exercises(modality);

CREATE TABLE IF NOT EXISTS workout_plans (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_plans_client ON workout_plans(client_id);

CREATE TABLE IF NOT EXISTS plan_routines (
  id TEXT PRIMARY KEY,
  plan_id TEXT,
  client_id TEXT NOT NULL,
  date TEXT NOT NULL,
  day_of_week INTEGER NOT NULL DEFAULT 0,
  routine_name TEXT NOT NULL,
  muscle_groups TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (plan_id) REFERENCES workout_plans(id) ON DELETE CASCADE,
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_routines_client_date ON plan_routines(client_id, date);
CREATE INDEX IF NOT EXISTS idx_routines_plan ON plan_routines(plan_id);

CREATE TABLE IF NOT EXISTS routine_exercises (
  id TEXT PRIMARY KEY,
  routine_id TEXT NOT NULL,
  exercise_id TEXT NOT NULL,
  custom_name TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 1,
  group_tag TEXT NOT NULL DEFAULT '',
  technique TEXT NOT NULL DEFAULT 'straight',
  notes TEXT NOT NULL DEFAULT '',
  target_sets INTEGER NOT NULL DEFAULT 3,
  target_reps TEXT NOT NULL DEFAULT '10-12',
  target_rir INTEGER NOT NULL DEFAULT 2,
  target_rest_sec INTEGER NOT NULL DEFAULT 90,
  target_weight REAL NOT NULL DEFAULT 0,
  weight_unit TEXT NOT NULL DEFAULT 'kg',
  FOREIGN KEY (routine_id) REFERENCES plan_routines(id) ON DELETE CASCADE,
  FOREIGN KEY (exercise_id) REFERENCES exercises(id)
);
CREATE INDEX IF NOT EXISTS idx_re_routine ON routine_exercises(routine_id, sort_order);

CREATE TABLE IF NOT EXISTS daily_set_results (
  id TEXT PRIMARY KEY,
  routine_exercise_id TEXT NOT NULL,
  date TEXT NOT NULL,
  set_number INTEGER NOT NULL,
  set_type TEXT NOT NULL DEFAULT 'normal',
  completed_reps INTEGER NOT NULL DEFAULT 0,
  weight_used REAL NOT NULL DEFAULT 0,
  weight_unit TEXT NOT NULL DEFAULT 'kg',
  actual_rir INTEGER NOT NULL DEFAULT 2,
  drop_details TEXT NOT NULL DEFAULT '[]',
  completed INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE(routine_exercise_id, date, set_number),
  FOREIGN KEY (routine_exercise_id) REFERENCES routine_exercises(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_sets_date ON daily_set_results(date);
CREATE INDEX IF NOT EXISTS idx_sets_re ON daily_set_results(routine_exercise_id);
