# Database Schema & ERD

- **IDs:** Client-generated **UUIDv7** (`BINARY(16)` on MySQL 8.4, `TEXT` 36-char UUID on SQLite).
- **Timestamps:** All timestamps are **UTC** (`DATETIME(3)` on MySQL, ISO-8601 UTC string `TEXT` on SQLite).
- **Day Grouping:** User logs store `local_date` (`DATE` / `YYYY-MM-DD`) + `tz_offset_min` (`SMALLINT` / `INTEGER`) so day rollups never drift across timezones.
- **Sync Metadata:** Synced tables carry `created_at`, `updated_at`, `deleted_at` (soft-delete tombstone), `version` (`INT >= 1`), and `device_id`.
- **Migrations:** Separate versioned migrations per engine (MySQL via Kysely migrator; SQLite via `PRAGMA user_version`).
- **Not Stored in Either DB:** User's Gemini API key (Android Keystore / secure storage only).

## Entity-Relationship Diagram

```mermaid
erDiagram
  users ||--o| user_profiles : has
  users ||--o| user_settings : has
  users ||--o{ user_goals : history
  users ||--o{ reminders : schedules
  users ||--o{ devices : registers
  users ||--o{ refresh_tokens : issues
  users ||--o{ one_time_codes : verifies
  users ||--o{ audit_log : records
  users ||--o{ foods : owns_custom
  foods ||--o{ food_aliases : aliases
  users ||--o{ meals : logs
  meals ||--o{ meal_items : contains
  foods |o--o{ meal_items : referenced_at_log
  users ||--o{ water_logs : logs
  users ||--o{ weight_logs : logs
  users ||--o{ step_logs : logs
  users ||--o{ user_milestones : earns
  users ||--o{ feedback : submits
  users ||--o{ change_log : tracks_sync
```

## MySQL 8.4 DDL (Server — `utf8mb4_unicode_ci`, `InnoDB`)

```sql
CREATE TABLE users (
  id BINARY(16) PRIMARY KEY,
  email VARCHAR(320) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  email_verified_at DATETIME(3) NULL,
  status ENUM('active','locked','deleted') NOT NULL DEFAULT 'active',
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_profiles (
  user_id BINARY(16) PRIMARY KEY,
  display_name VARCHAR(80) NOT NULL,
  sex ENUM('male','female','other') NOT NULL,
  birth_date DATE NOT NULL,
  height_cm DECIMAL(5,2) NOT NULL CHECK (height_cm BETWEEN 90 AND 260),
  activity_level ENUM('sedentary','light','moderate','very_active') NOT NULL,
  diet_preference VARCHAR(64) NOT NULL DEFAULT 'standard',
  cuisine_focus VARCHAR(64) NOT NULL DEFAULT 'general',
  version INT NOT NULL DEFAULT 1,
  device_id BINARY(16) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  deleted_at DATETIME(3) NULL,
  CONSTRAINT fk_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_settings (
  user_id BINARY(16) PRIMARY KEY,
  theme ENUM('light','dark','system') NOT NULL DEFAULT 'system',
  density ENUM('rich','compact') NOT NULL DEFAULT 'rich',
  weight_unit ENUM('kg','lb') NOT NULL DEFAULT 'kg',
  water_unit ENUM('l','ml','oz') NOT NULL DEFAULT 'l',
  height_unit ENUM('cm','ft_in') NOT NULL DEFAULT 'cm',
  app_lock_enabled TINYINT(1) NOT NULL DEFAULT 0,
  hide_in_recents TINYINT(1) NOT NULL DEFAULT 0,
  smart_log_enabled TINYINT(1) NOT NULL DEFAULT 1,
  version INT NOT NULL DEFAULT 1,
  device_id BINARY(16) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  deleted_at DATETIME(3) NULL,
  CONSTRAINT fk_settings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_goals (
  id BINARY(16) PRIMARY KEY,
  user_id BINARY(16) NOT NULL,
  goal_type ENUM('lose','maintain','gain') NOT NULL,
  pace_preset ENUM('gentle','moderate','faster','custom') NOT NULL,
  start_weight_kg DECIMAL(6,2) NOT NULL CHECK (start_weight_kg BETWEEN 25 AND 400),
  target_weight_kg DECIMAL(6,2) NOT NULL CHECK (target_weight_kg BETWEEN 25 AND 400),
  kcal_min INT NOT NULL CHECK (kcal_min BETWEEN 1000 AND 8000),
  kcal_max INT NOT NULL CHECK (kcal_max >= kcal_min AND kcal_max <= 9000),
  protein_g INT NOT NULL CHECK (protein_g BETWEEN 20 AND 600),
  carbs_g INT NOT NULL CHECK (carbs_g BETWEEN 0 AND 1200),
  fat_g INT NOT NULL CHECK (fat_g BETWEEN 10 AND 400),
  water_l DECIMAL(4,2) NOT NULL CHECK (water_l BETWEEN 0.5 AND 12.0),
  steps_target INT NOT NULL CHECK (steps_target BETWEEN 1000 AND 50000),
  weekly_pace_min_kg DECIMAL(4,2) NOT NULL CHECK (weekly_pace_min_kg >= 0),
  weekly_pace_max_kg DECIMAL(4,2) NOT NULL CHECK (weekly_pace_max_kg >= weekly_pace_min_kg),
  is_manual_override TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  effective_from DATE NOT NULL,
  version INT NOT NULL DEFAULT 1,
  device_id BINARY(16) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  deleted_at DATETIME(3) NULL,
  INDEX idx_goals_user_updated (user_id, updated_at),
  INDEX idx_goals_active (user_id, is_active, effective_from),
  CONSTRAINT fk_goals_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE reminders (
  id BINARY(16) PRIMARY KEY,
  user_id BINARY(16) NOT NULL,
  kind ENUM('meal_breakfast','meal_lunch','meal_dinner','water','weight','steps') NOT NULL,
  time_hhmm CHAR(5) NOT NULL,
  days_mask TINYINT UNSIGNED NOT NULL DEFAULT 127,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  version INT NOT NULL DEFAULT 1,
  device_id BINARY(16) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  deleted_at DATETIME(3) NULL,
  INDEX idx_reminders_user_updated (user_id, updated_at),
  CONSTRAINT fk_reminders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE devices (
  id BINARY(16) PRIMARY KEY,
  user_id BINARY(16) NOT NULL,
  platform ENUM('android','web','ios') NOT NULL,
  device_name VARCHAR(120) NOT NULL,
  app_version VARCHAR(32) NOT NULL,
  last_seen_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  INDEX idx_devices_user (user_id),
  CONSTRAINT fk_devices_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE refresh_tokens (
  id BINARY(16) PRIMARY KEY,
  user_id BINARY(16) NOT NULL,
  device_id BINARY(16) NOT NULL,
  family_id BINARY(16) NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME(3) NOT NULL,
  revoked_at DATETIME(3) NULL,
  replaced_by BINARY(16) NULL,
  created_at DATETIME(3) NOT NULL,
  INDEX idx_refresh_family (family_id),
  INDEX idx_refresh_user (user_id),
  CONSTRAINT fk_refresh_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE one_time_codes (
  id BINARY(16) PRIMARY KEY,
  user_id BINARY(16) NOT NULL,
  purpose ENUM('verify_email','reset_password') NOT NULL,
  code_hash CHAR(64) NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  expires_at DATETIME(3) NOT NULL,
  consumed_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL,
  INDEX idx_otp_user_purpose (user_id, purpose, created_at),
  CONSTRAINT fk_otp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_log (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BINARY(16) NULL,
  event_type VARCHAR(64) NOT NULL,
  ip_hash CHAR(64) NULL,
  user_agent VARCHAR(255) NULL,
  meta_json JSON NULL,
  created_at DATETIME(3) NOT NULL,
  INDEX idx_audit_user_time (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE foods (
  id BINARY(16) PRIMARY KEY,
  owner_user_id BINARY(16) NULL,
  name VARCHAR(160) NOT NULL,
  norm_key VARCHAR(160) NOT NULL,
  unit VARCHAR(40) NOT NULL,
  grams_per_unit DECIMAL(7,2) NOT NULL CHECK (grams_per_unit > 0),
  kcal DECIMAL(7,2) NOT NULL CHECK (kcal >= 0),
  protein_g DECIMAL(6,2) NOT NULL CHECK (protein_g >= 0),
  carbs_g DECIMAL(6,2) NOT NULL CHECK (carbs_g >= 0),
  fat_g DECIMAL(6,2) NOT NULL CHECK (fat_g >= 0),
  source ENUM('seed','user','ai') NOT NULL,
  confidence DECIMAL(3,2) NOT NULL DEFAULT 1.00 CHECK (confidence BETWEEN 0 AND 1),
  verified TINYINT(1) NOT NULL DEFAULT 0,
  is_favorite TINYINT(1) NOT NULL DEFAULT 0,
  use_count INT NOT NULL DEFAULT 0,
  last_used_at DATETIME(3) NULL,
  version INT NOT NULL DEFAULT 1,
  device_id BINARY(16) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  deleted_at DATETIME(3) NULL,
  INDEX idx_foods_owner_key (owner_user_id, norm_key),
  INDEX idx_foods_owner_updated (owner_user_id, updated_at),
  CONSTRAINT fk_foods_owner FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE food_aliases (
  id BINARY(16) PRIMARY KEY,
  food_id BINARY(16) NOT NULL,
  owner_user_id BINARY(16) NULL,
  alias_text VARCHAR(160) NOT NULL,
  norm_alias VARCHAR(160) NOT NULL,
  version INT NOT NULL DEFAULT 1,
  device_id BINARY(16) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  deleted_at DATETIME(3) NULL,
  INDEX idx_aliases_norm (owner_user_id, norm_alias),
  CONSTRAINT fk_aliases_food FOREIGN KEY (food_id) REFERENCES foods(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE meals (
  id BINARY(16) PRIMARY KEY,
  user_id BINARY(16) NOT NULL,
  local_date DATE NOT NULL,
  tz_offset_min SMALLINT NOT NULL,
  logged_at DATETIME(3) NOT NULL,
  slot ENUM('breakfast','lunch','dinner','snack') NOT NULL,
  title VARCHAR(240) NOT NULL,
  source ENUM('manual','text_ai','photo_ai','library') NOT NULL,
  total_kcal INT NOT NULL CHECK (total_kcal >= 0),
  total_protein_g DECIMAL(7,2) NOT NULL CHECK (total_protein_g >= 0),
  total_carbs_g DECIMAL(7,2) NOT NULL CHECK (total_carbs_g >= 0),
  total_fat_g DECIMAL(7,2) NOT NULL CHECK (total_fat_g >= 0),
  notes VARCHAR(500) NOT NULL DEFAULT '',
  version INT NOT NULL DEFAULT 1,
  device_id BINARY(16) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  deleted_at DATETIME(3) NULL,
  INDEX idx_meals_user_date (user_id, local_date),
  INDEX idx_meals_user_updated (user_id, updated_at),
  CONSTRAINT fk_meals_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE meal_items (
  id BINARY(16) PRIMARY KEY,
  meal_id BINARY(16) NOT NULL,
  user_id BINARY(16) NOT NULL,
  food_id BINARY(16) NULL,
  item_name VARCHAR(160) NOT NULL,
  qty DECIMAL(7,2) NOT NULL CHECK (qty > 0),
  unit VARCHAR(40) NOT NULL,
  grams DECIMAL(8,2) NOT NULL CHECK (grams >= 0),
  kcal DECIMAL(7,2) NOT NULL CHECK (kcal >= 0),
  protein_g DECIMAL(6,2) NOT NULL CHECK (protein_g >= 0),
  carbs_g DECIMAL(6,2) NOT NULL CHECK (carbs_g >= 0),
  fat_g DECIMAL(6,2) NOT NULL CHECK (fat_g >= 0),
  resolution_source ENUM('exact','alias','fuzzy','ai','manual') NOT NULL,
  version INT NOT NULL DEFAULT 1,
  device_id BINARY(16) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  deleted_at DATETIME(3) NULL,
  INDEX idx_meal_items_meal (meal_id),
  INDEX idx_meal_items_user_updated (user_id, updated_at),
  CONSTRAINT fk_items_meal FOREIGN KEY (meal_id) REFERENCES meals(id) ON DELETE CASCADE,
  CONSTRAINT fk_items_food FOREIGN KEY (food_id) REFERENCES foods(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE water_logs (
  id BINARY(16) PRIMARY KEY,
  user_id BINARY(16) NOT NULL,
  local_date DATE NOT NULL,
  tz_offset_min SMALLINT NOT NULL,
  logged_at DATETIME(3) NOT NULL,
  amount_ml INT NOT NULL CHECK (amount_ml BETWEEN 1 AND 10000),
  label VARCHAR(120) NOT NULL DEFAULT '',
  version INT NOT NULL DEFAULT 1,
  device_id BINARY(16) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  deleted_at DATETIME(3) NULL,
  INDEX idx_water_user_date (user_id, local_date),
  INDEX idx_water_user_updated (user_id, updated_at),
  CONSTRAINT fk_water_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE weight_logs (
  id BINARY(16) PRIMARY KEY,
  user_id BINARY(16) NOT NULL,
  local_date DATE NOT NULL,
  tz_offset_min SMALLINT NOT NULL,
  logged_at DATETIME(3) NOT NULL,
  weight_kg DECIMAL(6,2) NOT NULL CHECK (weight_kg BETWEEN 25 AND 400),
  notes VARCHAR(300) NOT NULL DEFAULT '',
  version INT NOT NULL DEFAULT 1,
  device_id BINARY(16) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  deleted_at DATETIME(3) NULL,
  INDEX idx_weight_user_date (user_id, local_date),
  INDEX idx_weight_user_updated (user_id, updated_at),
  CONSTRAINT fk_weight_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE step_logs (
  id BINARY(16) PRIMARY KEY,
  user_id BINARY(16) NOT NULL,
  local_date DATE NOT NULL,
  tz_offset_min SMALLINT NOT NULL,
  logged_at DATETIME(3) NOT NULL,
  steps INT NOT NULL CHECK (steps BETWEEN 0 AND 200000),
  source ENUM('manual','health_connect','pedometer') NOT NULL DEFAULT 'manual',
  notes VARCHAR(300) NOT NULL DEFAULT '',
  version INT NOT NULL DEFAULT 1,
  device_id BINARY(16) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  deleted_at DATETIME(3) NULL,
  UNIQUE KEY uq_steps_user_date_source (user_id, local_date, source),
  INDEX idx_steps_user_date (user_id, local_date),
  INDEX idx_steps_user_updated (user_id, updated_at),
  CONSTRAINT fk_steps_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_milestones (
  id BINARY(16) PRIMARY KEY,
  user_id BINARY(16) NOT NULL,
  milestone_key VARCHAR(64) NOT NULL,
  achieved_at DATETIME(3) NOT NULL,
  value_num DECIMAL(10,2) NOT NULL,
  version INT NOT NULL DEFAULT 1,
  device_id BINARY(16) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  deleted_at DATETIME(3) NULL,
  UNIQUE KEY uq_milestone_user_key (user_id, milestone_key),
  INDEX idx_milestones_user_updated (user_id, updated_at),
  CONSTRAINT fk_milestones_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE feedback (
  id BINARY(16) PRIMARY KEY,
  user_id BINARY(16) NOT NULL,
  category ENUM('bug','feature','nutrition','other') NOT NULL,
  message TEXT NOT NULL,
  app_version VARCHAR(32) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  INDEX idx_feedback_user (user_id),
  CONSTRAINT fk_feedback_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE change_log (
  seq BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BINARY(16) NOT NULL,
  entity ENUM('profile','settings','goals','reminders','foods','food_aliases','meals','meal_items','water_logs','weight_logs','step_logs','milestones') NOT NULL,
  entity_id BINARY(16) NOT NULL,
  op ENUM('upsert','delete') NOT NULL,
  changed_at DATETIME(3) NOT NULL,
  INDEX idx_changelog_user_seq (user_id, seq)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

## SQLite DDL Additions (Device — SQLCipher + WASM)

SQLite mirrors all synced domain tables above (`TEXT` UUIDv7 PKs, `TEXT` UTC ISO timestamps, `INTEGER` booleans) plus three local-only tables:

```sql
CREATE TABLE outbox (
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

CREATE TABLE sync_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  user_id TEXT NULL,
  cursor INTEGER NOT NULL DEFAULT 0,
  last_sync_at TEXT NULL,
  status TEXT NOT NULL DEFAULT 'idle' CHECK (status IN ('idle','syncing','offline','error')),
  last_error TEXT NULL,
  migrated_from_idb_v1 INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE daily_rollups (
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
```
