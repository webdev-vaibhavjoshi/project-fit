/**
 * @file SQLite schema migration v1 implementing all NutriTrack domain, rollup, and outbox tables.
 */
export const MIGRATION_001_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  sex TEXT NOT NULL CHECK (sex IN ('male','female','other')),
  birth_date TEXT NOT NULL,
  height_cm REAL NOT NULL CHECK (height_cm BETWEEN 90 AND 260),
  activity_level TEXT NOT NULL CHECK (activity_level IN ('sedentary','light','moderate','very_active')),
  diet_preference TEXT NOT NULL DEFAULT 'standard',
  cuisine_focus TEXT NOT NULL DEFAULT 'general',
  version INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL
);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id TEXT PRIMARY KEY,
  theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('light','dark','system')),
  density TEXT NOT NULL DEFAULT 'rich' CHECK (density IN ('rich','compact')),
  weight_unit TEXT NOT NULL DEFAULT 'kg' CHECK (weight_unit IN ('kg','lb')),
  water_unit TEXT NOT NULL DEFAULT 'l' CHECK (water_unit IN ('l','ml','oz')),
  height_unit TEXT NOT NULL DEFAULT 'cm' CHECK (height_unit IN ('cm','ft_in')),
  app_lock_enabled INTEGER NOT NULL DEFAULT 0 CHECK (app_lock_enabled IN (0,1)),
  hide_in_recents INTEGER NOT NULL DEFAULT 0 CHECK (hide_in_recents IN (0,1)),
  smart_log_enabled INTEGER NOT NULL DEFAULT 1 CHECK (smart_log_enabled IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL
);

CREATE TABLE IF NOT EXISTS user_goals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  goal_type TEXT NOT NULL CHECK (goal_type IN ('lose','maintain','gain')),
  pace_preset TEXT NOT NULL CHECK (pace_preset IN ('gentle','moderate','faster','custom')),
  start_weight_kg REAL NOT NULL CHECK (start_weight_kg BETWEEN 25 AND 400),
  target_weight_kg REAL NOT NULL CHECK (target_weight_kg BETWEEN 25 AND 400),
  kcal_min INTEGER NOT NULL CHECK (kcal_min BETWEEN 1000 AND 8000),
  kcal_max INTEGER NOT NULL CHECK (kcal_max >= kcal_min AND kcal_max <= 9000),
  protein_g INTEGER NOT NULL CHECK (protein_g BETWEEN 20 AND 600),
  carbs_g INTEGER NOT NULL CHECK (carbs_g BETWEEN 0 AND 1200),
  fat_g INTEGER NOT NULL CHECK (fat_g BETWEEN 10 AND 400),
  water_l REAL NOT NULL CHECK (water_l BETWEEN 0.5 AND 12.0),
  steps_target INTEGER NOT NULL CHECK (steps_target BETWEEN 1000 AND 50000),
  weekly_pace_min_kg REAL NOT NULL CHECK (weekly_pace_min_kg >= 0),
  weekly_pace_max_kg REAL NOT NULL CHECK (weekly_pace_max_kg >= weekly_pace_min_kg),
  is_manual_override INTEGER NOT NULL DEFAULT 0 CHECK (is_manual_override IN (0,1)),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  effective_from TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_goals_user_updated ON user_goals (user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_goals_active ON user_goals (user_id, is_active, effective_from);

CREATE TABLE IF NOT EXISTS reminders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('meal_breakfast','meal_lunch','meal_dinner','water','weight','steps')),
  time_hhmm TEXT NOT NULL,
  days_mask INTEGER NOT NULL DEFAULT 127,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_reminders_user_updated ON reminders (user_id, updated_at);

CREATE TABLE IF NOT EXISTS foods (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NULL,
  name TEXT NOT NULL,
  norm_key TEXT NOT NULL,
  unit TEXT NOT NULL,
  grams_per_unit REAL NOT NULL CHECK (grams_per_unit > 0),
  kcal REAL NOT NULL CHECK (kcal >= 0),
  protein_g REAL NOT NULL CHECK (protein_g >= 0),
  carbs_g REAL NOT NULL CHECK (carbs_g >= 0),
  fat_g REAL NOT NULL CHECK (fat_g >= 0),
  source TEXT NOT NULL CHECK (source IN ('seed','user','ai')),
  confidence REAL NOT NULL DEFAULT 1.0 CHECK (confidence BETWEEN 0 AND 1),
  verified INTEGER NOT NULL DEFAULT 0 CHECK (verified IN (0,1)),
  is_favorite INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0,1)),
  use_count INTEGER NOT NULL DEFAULT 0,
  last_used_at TEXT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_foods_owner_key ON foods (owner_user_id, norm_key);
CREATE INDEX IF NOT EXISTS idx_foods_owner_updated ON foods (owner_user_id, updated_at);

CREATE TABLE IF NOT EXISTS food_aliases (
  id TEXT PRIMARY KEY,
  food_id TEXT NOT NULL REFERENCES foods(id) ON DELETE CASCADE,
  owner_user_id TEXT NULL,
  alias_text TEXT NOT NULL,
  norm_alias TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_aliases_norm ON food_aliases (owner_user_id, norm_alias);

CREATE TABLE IF NOT EXISTS meals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  tz_offset_min INTEGER NOT NULL,
  logged_at TEXT NOT NULL,
  slot TEXT NOT NULL CHECK (slot IN ('breakfast','lunch','dinner','snack')),
  title TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('manual','text_ai','photo_ai','library')),
  total_kcal INTEGER NOT NULL CHECK (total_kcal >= 0),
  total_protein_g REAL NOT NULL CHECK (total_protein_g >= 0),
  total_carbs_g REAL NOT NULL CHECK (total_carbs_g >= 0),
  total_fat_g REAL NOT NULL CHECK (total_fat_g >= 0),
  notes TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_meals_user_date ON meals (user_id, local_date);
CREATE INDEX IF NOT EXISTS idx_meals_user_updated ON meals (user_id, updated_at);

CREATE TABLE IF NOT EXISTS meal_items (
  id TEXT PRIMARY KEY,
  meal_id TEXT NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  food_id TEXT NULL REFERENCES foods(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  qty REAL NOT NULL CHECK (qty > 0),
  unit TEXT NOT NULL,
  grams REAL NOT NULL CHECK (grams >= 0),
  kcal REAL NOT NULL CHECK (kcal >= 0),
  protein_g REAL NOT NULL CHECK (protein_g >= 0),
  carbs_g REAL NOT NULL CHECK (carbs_g >= 0),
  fat_g REAL NOT NULL CHECK (fat_g >= 0),
  resolution_source TEXT NOT NULL CHECK (resolution_source IN ('exact','alias','fuzzy','ai','manual')),
  version INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_meal_items_meal ON meal_items (meal_id);
CREATE INDEX IF NOT EXISTS idx_meal_items_user_updated ON meal_items (user_id, updated_at);

CREATE TABLE IF NOT EXISTS water_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  tz_offset_min INTEGER NOT NULL,
  logged_at TEXT NOT NULL,
  amount_ml INTEGER NOT NULL CHECK (amount_ml BETWEEN 1 AND 10000),
  label TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_water_user_date ON water_logs (user_id, local_date);
CREATE INDEX IF NOT EXISTS idx_water_user_updated ON water_logs (user_id, updated_at);

CREATE TABLE IF NOT EXISTS weight_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  tz_offset_min INTEGER NOT NULL,
  logged_at TEXT NOT NULL,
  weight_kg REAL NOT NULL CHECK (weight_kg BETWEEN 25 AND 400),
  notes TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_weight_user_date ON weight_logs (user_id, local_date);
CREATE INDEX IF NOT EXISTS idx_weight_user_updated ON weight_logs (user_id, updated_at);

CREATE TABLE IF NOT EXISTS step_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  tz_offset_min INTEGER NOT NULL,
  logged_at TEXT NOT NULL,
  steps INTEGER NOT NULL CHECK (steps BETWEEN 0 AND 200000),
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','health_connect','pedometer')),
  notes TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL,
  UNIQUE (user_id, local_date, source)
);
CREATE INDEX IF NOT EXISTS idx_steps_user_date ON step_logs (user_id, local_date);
CREATE INDEX IF NOT EXISTS idx_steps_user_updated ON step_logs (user_id, updated_at);

CREATE TABLE IF NOT EXISTS user_milestones (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  milestone_key TEXT NOT NULL,
  achieved_at TEXT NOT NULL,
  value_num REAL NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  device_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL,
  UNIQUE (user_id, milestone_key)
);
CREATE INDEX IF NOT EXISTS idx_milestones_user_updated ON user_milestones (user_id, updated_at);

CREATE TABLE IF NOT EXISTS outbox (
  id TEXT PRIMARY KEY,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  op TEXT NOT NULL CHECK (op IN ('upsert','delete')),
  payload TEXT NOT NULL,
  client_mutation_id TEXT NOT NULL UNIQUE,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_retry_at TEXT NOT NULL,
  last_error TEXT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_outbox_retry ON outbox (next_retry_at, created_at);

CREATE TABLE IF NOT EXISTS sync_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  user_id TEXT NULL,
  cursor INTEGER NOT NULL DEFAULT 0,
  last_sync_at TEXT NULL,
  status TEXT NOT NULL DEFAULT 'idle' CHECK (status IN ('idle','syncing','offline','error')),
  last_error TEXT NULL,
  migrated_from_idb_v1 INTEGER NOT NULL DEFAULT 0 CHECK (migrated_from_idb_v1 IN (0,1))
);

INSERT OR IGNORE INTO sync_state (id, cursor, status, migrated_from_idb_v1)
VALUES (1, 0, 'idle', 0);

CREATE TABLE IF NOT EXISTS daily_rollups (
  user_id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  meals_count INTEGER NOT NULL DEFAULT 0,
  total_kcal INTEGER NOT NULL DEFAULT 0,
  protein_g REAL NOT NULL DEFAULT 0,
  carbs_g REAL NOT NULL DEFAULT 0,
  fat_g REAL NOT NULL DEFAULT 0,
  water_ml INTEGER NOT NULL DEFAULT 0,
  weight_kg REAL NULL,
  steps INTEGER NOT NULL DEFAULT 0,
  recomputed_at TEXT NOT NULL,
  PRIMARY KEY (user_id, local_date)
);
`;
