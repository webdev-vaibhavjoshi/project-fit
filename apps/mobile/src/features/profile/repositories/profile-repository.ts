/**
 * @file Parameterized SQLite repository and mappers for user profile, settings, active goals, and reminders.
 */
import {
  uuidv7,
  type ActivityLevel,
  type DensityMode,
  type GoalType,
  type HeightUnit,
  type PacePreset,
  type Reminder,
  type ReminderKind,
  type BiologicalSex,
  type ThemeMode,
  type UserGoal,
  type UserProfile,
  type UserSettings,
  type WaterUnit,
  type WeightUnit,
} from '@nutritrack/shared';
import { enqueueOutboxMutation, getDatabase, type SqliteExecutor } from '../../../db';

interface ProfileRow extends Record<string, unknown> {
  user_id: string;
  display_name: string;
  sex: BiologicalSex;
  birth_date: string;
  height_cm: number;
  activity_level: ActivityLevel;
  diet_preference: string;
  cuisine_focus: string;
  version: number;
  device_id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface SettingsRow extends Record<string, unknown> {
  user_id: string;
  theme: ThemeMode;
  density: DensityMode;
  weight_unit: WeightUnit;
  water_unit: WaterUnit;
  height_unit: HeightUnit;
  app_lock_enabled: number;
  hide_in_recents: number;
  smart_log_enabled: number;
  version: number;
  device_id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface GoalRow extends Record<string, unknown> {
  id: string;
  user_id: string;
  goal_type: GoalType;
  pace_preset: PacePreset;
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
  device_id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface ReminderRow extends Record<string, unknown> {
  id: string;
  user_id: string;
  kind: ReminderKind;
  time_hhmm: string;
  days_mask: number;
  enabled: number;
  version: number;
  device_id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

/**
 * Map a SQLite `user_profiles` row into domain `UserProfile`.
 */
export function mapProfileRowToDomain(r: ProfileRow): UserProfile {
  return {
    userId: r.user_id,
    displayName: r.display_name,
    sex: r.sex,
    birthDate: r.birth_date,
    heightCm: Number(r.height_cm),
    activityLevel: r.activity_level,
    dietPreference: r.diet_preference,
    cuisineFocus: r.cuisine_focus,
    version: Number(r.version),
    deviceId: r.device_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

/**
 * Map a SQLite `user_settings` row into domain `UserSettings`.
 */
export function mapSettingsRowToDomain(r: SettingsRow): UserSettings {
  return {
    userId: r.user_id,
    theme: r.theme,
    density: r.density,
    weightUnit: r.weight_unit,
    waterUnit: r.water_unit,
    heightUnit: r.height_unit,
    appLockEnabled: Boolean(r.app_lock_enabled),
    hideInRecents: Boolean(r.hide_in_recents),
    smartLogEnabled: Boolean(r.smart_log_enabled),
    version: Number(r.version),
    deviceId: r.device_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

/**
 * Map a SQLite `user_goals` row into domain `UserGoal`.
 */
export function mapGoalRowToDomain(r: GoalRow): UserGoal {
  return {
    id: r.id,
    userId: r.user_id,
    goalType: r.goal_type,
    pacePreset: r.pace_preset,
    startWeightKg: Number(r.start_weight_kg),
    targetWeightKg: Number(r.target_weight_kg),
    kcalMin: Number(r.kcal_min),
    kcalMax: Number(r.kcal_max),
    proteinG: Number(r.protein_g),
    carbsG: Number(r.carbs_g),
    fatG: Number(r.fat_g),
    waterL: Number(r.water_l),
    stepsTarget: Number(r.steps_target),
    weeklyPaceMinKg: Number(r.weekly_pace_min_kg),
    weeklyPaceMaxKg: Number(r.weekly_pace_max_kg),
    isManualOverride: Boolean(r.is_manual_override),
    isActive: Boolean(r.is_active),
    effectiveFrom: r.effective_from,
    version: Number(r.version),
    deviceId: r.device_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

/**
 * Map a SQLite `reminders` row into domain `Reminder`.
 */
export function mapReminderRowToDomain(r: ReminderRow): Reminder {
  return {
    id: r.id,
    userId: r.user_id,
    kind: r.kind,
    timeHhmm: r.time_hhmm,
    daysMask: Number(r.days_mask),
    enabled: Boolean(r.enabled),
    version: Number(r.version),
    deviceId: r.device_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

/**
 * Read user profile for `userId` or null if onboarding has not completed.
 */
export async function getUserProfile(
  db: SqliteExecutor | undefined,
  userId: string,
): Promise<UserProfile | null> {
  const exec = db ?? (await getDatabase());
  const [row] = await exec.query<ProfileRow>(
    'SELECT * FROM user_profiles WHERE user_id = ? AND deleted_at IS NULL',
    [userId],
  );
  return row ? mapProfileRowToDomain(row) : null;
}

/**
 * Upsert user profile and queue outbox mutation.
 */
export async function saveUserProfile(
  db: SqliteExecutor | undefined,
  input: Omit<UserProfile, 'version' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
): Promise<UserProfile> {
  const exec = db ?? (await getDatabase());
  const now = new Date().toISOString();
  return exec.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO user_profiles (
        user_id, display_name, sex, birth_date, height_cm, activity_level,
        diet_preference, cuisine_focus, version, device_id, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, NULL)
      ON CONFLICT (user_id) DO UPDATE SET
        display_name = excluded.display_name,
        sex = excluded.sex,
        birth_date = excluded.birth_date,
        height_cm = excluded.height_cm,
        activity_level = excluded.activity_level,
        diet_preference = excluded.diet_preference,
        cuisine_focus = excluded.cuisine_focus,
        version = user_profiles.version + 1,
        device_id = excluded.device_id,
        updated_at = excluded.updated_at,
        deleted_at = NULL`,
      [
        input.userId,
        input.displayName.trim(),
        input.sex,
        input.birthDate,
        input.heightCm,
        input.activityLevel,
        input.dietPreference,
        input.cuisineFocus,
        input.deviceId,
        now,
        now,
      ],
    );
    const [row] = await tx.query<ProfileRow>('SELECT * FROM user_profiles WHERE user_id = ?', [
      input.userId,
    ]);
    const domain = mapProfileRowToDomain(row!);
    await enqueueOutboxMutation(
      tx,
      { entity: 'profile', entityId: input.userId, op: 'upsert', payload: { ...domain } },
      now,
    );
    return domain;
  });
}

/**
 * Read user settings (returns null if never persisted).
 */
export async function getUserSettings(
  db: SqliteExecutor | undefined,
  userId: string,
): Promise<UserSettings | null> {
  const exec = db ?? (await getDatabase());
  const [row] = await exec.query<SettingsRow>(
    'SELECT * FROM user_settings WHERE user_id = ? AND deleted_at IS NULL',
    [userId],
  );
  return row ? mapSettingsRowToDomain(row) : null;
}

/**
 * Upsert user settings and queue outbox mutation.
 */
export async function saveUserSettings(
  db: SqliteExecutor | undefined,
  input: Omit<UserSettings, 'version' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
): Promise<UserSettings> {
  const exec = db ?? (await getDatabase());
  const now = new Date().toISOString();
  return exec.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO user_settings (
        user_id, theme, density, weight_unit, water_unit, height_unit,
        app_lock_enabled, hide_in_recents, smart_log_enabled,
        version, device_id, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, NULL)
      ON CONFLICT (user_id) DO UPDATE SET
        theme = excluded.theme,
        density = excluded.density,
        weight_unit = excluded.weight_unit,
        water_unit = excluded.water_unit,
        height_unit = excluded.height_unit,
        app_lock_enabled = excluded.app_lock_enabled,
        hide_in_recents = excluded.hide_in_recents,
        smart_log_enabled = excluded.smart_log_enabled,
        version = user_settings.version + 1,
        device_id = excluded.device_id,
        updated_at = excluded.updated_at,
        deleted_at = NULL`,
      [
        input.userId,
        input.theme,
        input.density,
        input.weightUnit,
        input.waterUnit,
        input.heightUnit,
        input.appLockEnabled ? 1 : 0,
        input.hideInRecents ? 1 : 0,
        input.smartLogEnabled ? 1 : 0,
        input.deviceId,
        now,
        now,
      ],
    );
    const [row] = await tx.query<SettingsRow>('SELECT * FROM user_settings WHERE user_id = ?', [
      input.userId,
    ]);
    const domain = mapSettingsRowToDomain(row!);
    await enqueueOutboxMutation(
      tx,
      { entity: 'settings', entityId: input.userId, op: 'upsert', payload: { ...domain } },
      now,
    );
    return domain;
  });
}

/**
 * Fetch the active nutrition goal for `userId`.
 */
export async function getActiveGoal(
  db: SqliteExecutor | undefined,
  userId: string,
): Promise<UserGoal | null> {
  const exec = db ?? (await getDatabase());
  const [row] = await exec.query<GoalRow>(
    `SELECT * FROM user_goals
     WHERE user_id = ? AND is_active = 1 AND deleted_at IS NULL
     ORDER BY effective_from DESC, updated_at DESC
     LIMIT 1`,
    [userId],
  );
  return row ? mapGoalRowToDomain(row) : null;
}

/**
 * Deactivate previous goals and insert a new active goal version atomically.
 */
export async function saveActiveGoal(
  db: SqliteExecutor | undefined,
  input: Omit<UserGoal, 'id' | 'isActive' | 'version' | 'createdAt' | 'updatedAt' | 'deletedAt'> & {
    id?: string;
  },
): Promise<UserGoal> {
  const exec = db ?? (await getDatabase());
  const id = input.id ?? uuidv7();
  const now = new Date().toISOString();
  return exec.transaction(async (tx) => {
    await tx.run(
      'UPDATE user_goals SET is_active = 0, updated_at = ? WHERE user_id = ? AND is_active = 1',
      [now, input.userId],
    );
    await tx.run(
      `INSERT INTO user_goals (
        id, user_id, goal_type, pace_preset, start_weight_kg, target_weight_kg,
        kcal_min, kcal_max, protein_g, carbs_g, fat_g, water_l, steps_target,
        weekly_pace_min_kg, weekly_pace_max_kg, is_manual_override, is_active,
        effective_from, version, device_id, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 1, ?, ?, ?, NULL)`,
      [
        id,
        input.userId,
        input.goalType,
        input.pacePreset,
        input.startWeightKg,
        input.targetWeightKg,
        input.kcalMin,
        input.kcalMax,
        input.proteinG,
        input.carbsG,
        input.fatG,
        input.waterL,
        input.stepsTarget,
        input.weeklyPaceMinKg,
        input.weeklyPaceMaxKg,
        input.isManualOverride ? 1 : 0,
        input.effectiveFrom,
        input.deviceId,
        now,
        now,
      ],
    );
    const [row] = await tx.query<GoalRow>('SELECT * FROM user_goals WHERE id = ?', [id]);
    const domain = mapGoalRowToDomain(row!);
    await enqueueOutboxMutation(
      tx,
      { entity: 'goals', entityId: id, op: 'upsert', payload: { ...domain } },
      now,
    );
    return domain;
  });
}

/**
 * List active reminder schedules for `userId`.
 */
export async function listReminders(db: SqliteExecutor, userId: string): Promise<Reminder[]> {
  const rows = await db.query<ReminderRow>(
    'SELECT * FROM reminders WHERE user_id = ? AND deleted_at IS NULL ORDER BY time_hhmm ASC',
    [userId],
  );
  return rows.map(mapReminderRowToDomain);
}
