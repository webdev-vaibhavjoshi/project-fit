/**
 * @file Parameterized SQLite repository persisting initial onboarding profile, settings, goals, and baseline weight.
 */
import {
  uuidv7,
  type ActivityLevel,
  type BiologicalSex,
  type CalculatedPlanTargets,
  type GoalType,
  type PacePreset,
} from '@nutritrack/shared';
import { enqueueOutboxMutation, getDatabase, recomputeDailyRollup } from '../../../db';

export interface SaveOnboardingBundleInput {
  userId: string;
  deviceId: string;
  displayName: string;
  sex: BiologicalSex;
  birthDate: string;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  goalType: GoalType;
  pacePreset: PacePreset;
  activityLevel: ActivityLevel;
  dietPreference: string;
  cuisineFocus: string;
  targets: CalculatedPlanTargets;
}

/**
 * Persist profile, settings, active goal, starting weight, and daily rollup in one transaction.
 */
export async function persistOnboardingBundle(input: SaveOnboardingBundleInput): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const todayIso = now.slice(0, 10);
  const tzOffsetMin = -new Date().getTimezoneOffset();
  const goalId = uuidv7();
  const weightId = uuidv7();

  await db.transaction(async (tx) => {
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
        input.displayName.trim() || 'NutriTrack User',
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

    await tx.run(
      `INSERT OR IGNORE INTO user_settings (
        user_id, theme, density, weight_unit, water_unit, height_unit,
        app_lock_enabled, hide_in_recents, smart_log_enabled,
        version, device_id, created_at, updated_at, deleted_at
      ) VALUES (?, 'light', 'rich', 'kg', 'l', 'cm', 0, 0, 1, 1, ?, ?, ?, NULL)`,
      [input.userId, input.deviceId, now, now],
    );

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
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, 1, ?, ?, ?, NULL)`,
      [
        goalId,
        input.userId,
        input.goalType,
        input.pacePreset,
        input.currentWeightKg,
        input.targetWeightKg,
        input.targets.kcalMin,
        input.targets.kcalMax,
        input.targets.proteinG,
        input.targets.carbsG,
        input.targets.fatG,
        input.targets.waterL,
        input.targets.stepsTarget,
        input.targets.weeklyPaceMinKg,
        input.targets.weeklyPaceMaxKg,
        todayIso,
        input.deviceId,
        now,
        now,
      ],
    );

    await tx.run(
      `INSERT INTO weight_logs (
        id, user_id, local_date, tz_offset_min, logged_at, weight_kg, notes,
        version, device_id, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'Starting weight', 1, ?, ?, ?, NULL)`,
      [
        weightId,
        input.userId,
        todayIso,
        tzOffsetMin,
        now,
        input.currentWeightKg,
        input.deviceId,
        now,
        now,
      ],
    );

    await enqueueOutboxMutation(
      tx,
      {
        entity: 'profile',
        entityId: input.userId,
        op: 'upsert',
        payload: { userId: input.userId },
      },
      now,
    );
    await enqueueOutboxMutation(
      tx,
      { entity: 'goals', entityId: goalId, op: 'upsert', payload: { id: goalId } },
      now,
    );
    await enqueueOutboxMutation(
      tx,
      {
        entity: 'weight_logs',
        entityId: weightId,
        op: 'upsert',
        payload: { id: weightId, weightKg: input.currentWeightKg },
      },
      now,
    );
    await recomputeDailyRollup(tx, input.userId, todayIso, now);
  });
}
