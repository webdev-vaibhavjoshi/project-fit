/**
 * @file Strict Kysely TypeScript schema definitions for MySQL 8.4 tables.
 */
import type { Generated, Insertable, Selectable, Updateable } from 'kysely';

export interface UsersTable {
  id: Buffer;
  email: string;
  password_hash: string;
  email_verified_at: Date | null;
  status: 'active' | 'locked' | 'deleted';
  created_at: Date;
  updated_at: Date;
}

export interface UserProfilesTable {
  user_id: Buffer;
  display_name: string;
  sex: 'male' | 'female' | 'other';
  birth_date: string;
  height_cm: number;
  activity_level: 'sedentary' | 'light' | 'moderate' | 'very_active';
  diet_preference: string;
  cuisine_focus: string;
  version: number;
  device_id: Buffer;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface UserSettingsTable {
  user_id: Buffer;
  theme: 'light' | 'dark' | 'system';
  density: 'rich' | 'compact';
  weight_unit: 'kg' | 'lb';
  water_unit: 'l' | 'ml' | 'oz';
  height_unit: 'cm' | 'ft_in';
  app_lock_enabled: number;
  hide_in_recents: number;
  smart_log_enabled: number;
  version: number;
  device_id: Buffer;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface UserGoalsTable {
  id: Buffer;
  user_id: Buffer;
  goal_type: 'lose' | 'maintain' | 'gain';
  pace_preset: 'gentle' | 'moderate' | 'faster' | 'custom';
  start_weight_kg: number;
  target_weight_kg: number;
  kcal_min: number;
  kcal_max: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  water_l: number;
  steps_target: number;
  weekly_pace_min_kg: number;
  weekly_pace_max_kg: number;
  is_manual_override: number;
  is_active: number;
  effective_from: string;
  version: number;
  device_id: Buffer;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface RemindersTable {
  id: Buffer;
  user_id: Buffer;
  kind: 'meal_breakfast' | 'meal_lunch' | 'meal_dinner' | 'water' | 'weight' | 'steps';
  time_hhmm: string;
  days_mask: number;
  enabled: number;
  version: number;
  device_id: Buffer;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface DevicesTable {
  id: Buffer;
  user_id: Buffer;
  platform: 'android' | 'web' | 'ios';
  device_name: string;
  app_version: string;
  last_seen_at: Date;
  created_at: Date;
}

export interface RefreshTokensTable {
  id: Buffer;
  user_id: Buffer;
  device_id: Buffer;
  family_id: Buffer;
  token_hash: string;
  expires_at: Date;
  revoked_at: Date | null;
  replaced_by: Buffer | null;
  created_at: Date;
}

export interface OneTimeCodesTable {
  id: Buffer;
  user_id: Buffer;
  purpose: 'verify_email' | 'reset_password';
  code_hash: string;
  attempts: number;
  expires_at: Date;
  consumed_at: Date | null;
  created_at: Date;
}

export interface AuditLogTable {
  id: Generated<number>;
  user_id: Buffer | null;
  event_type: string;
  ip_hash: string | null;
  user_agent: string | null;
  meta_json: string | null;
  created_at: Date;
}

export interface FoodsTable {
  id: Buffer;
  owner_user_id: Buffer | null;
  name: string;
  norm_key: string;
  unit: string;
  grams_per_unit: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  source: 'seed' | 'user' | 'ai';
  confidence: number;
  verified: number;
  is_favorite: number;
  use_count: number;
  last_used_at: Date | null;
  version: number;
  device_id: Buffer;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface FoodAliasesTable {
  id: Buffer;
  food_id: Buffer;
  owner_user_id: Buffer | null;
  alias_text: string;
  norm_alias: string;
  version: number;
  device_id: Buffer;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface MealsTable {
  id: Buffer;
  user_id: Buffer;
  local_date: string;
  tz_offset_min: number;
  logged_at: Date;
  slot: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  title: string;
  source: 'manual' | 'text_ai' | 'photo_ai' | 'library';
  total_kcal: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
  notes: string;
  version: number;
  device_id: Buffer;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface MealItemsTable {
  id: Buffer;
  meal_id: Buffer;
  user_id: Buffer;
  food_id: Buffer | null;
  item_name: string;
  qty: number;
  unit: string;
  grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  resolution_source: 'exact' | 'alias' | 'fuzzy' | 'ai' | 'manual';
  version: number;
  device_id: Buffer;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface WaterLogsTable {
  id: Buffer;
  user_id: Buffer;
  local_date: string;
  tz_offset_min: number;
  logged_at: Date;
  amount_ml: number;
  label: string;
  version: number;
  device_id: Buffer;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface WeightLogsTable {
  id: Buffer;
  user_id: Buffer;
  local_date: string;
  tz_offset_min: number;
  logged_at: Date;
  weight_kg: number;
  notes: string;
  version: number;
  device_id: Buffer;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface StepLogsTable {
  id: Buffer;
  user_id: Buffer;
  local_date: string;
  tz_offset_min: number;
  logged_at: Date;
  steps: number;
  source: 'manual' | 'health_connect' | 'pedometer';
  notes: string;
  version: number;
  device_id: Buffer;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface UserMilestonesTable {
  id: Buffer;
  user_id: Buffer;
  milestone_key: string;
  achieved_at: Date;
  value_num: number;
  version: number;
  device_id: Buffer;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface FeedbackTable {
  id: Buffer;
  user_id: Buffer;
  category: 'bug' | 'feature' | 'nutrition' | 'other';
  message: string;
  app_version: string;
  created_at: Date;
}

export interface ChangeLogTable {
  seq: Generated<number>;
  user_id: Buffer;
  entity:
    | 'profile'
    | 'settings'
    | 'goals'
    | 'reminders'
    | 'foods'
    | 'food_aliases'
    | 'meals'
    | 'meal_items'
    | 'water_logs'
    | 'weight_logs'
    | 'step_logs'
    | 'milestones';
  entity_id: Buffer;
  op: 'upsert' | 'delete';
  changed_at: Date;
}

export interface Database {
  users: UsersTable;
  user_profiles: UserProfilesTable;
  user_settings: UserSettingsTable;
  user_goals: UserGoalsTable;
  reminders: RemindersTable;
  devices: DevicesTable;
  refresh_tokens: RefreshTokensTable;
  one_time_codes: OneTimeCodesTable;
  audit_log: AuditLogTable;
  foods: FoodsTable;
  food_aliases: FoodAliasesTable;
  meals: MealsTable;
  meal_items: MealItemsTable;
  water_logs: WaterLogsTable;
  weight_logs: WeightLogsTable;
  step_logs: StepLogsTable;
  user_milestones: UserMilestonesTable;
  feedback: FeedbackTable;
  change_log: ChangeLogTable;
}

export type UserRow = Selectable<UsersTable>;
export type NewUserRow = Insertable<UsersTable>;
export type UpdateUserRow = Updateable<UsersTable>;
