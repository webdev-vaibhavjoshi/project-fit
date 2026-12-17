/**
 * @file Derived `daily_rollups` recomputation helper kept local to SQLite (never synced).
 */
import type { DailyRollup } from '@nutritrack/shared';
import type { SqliteExecutor } from './types';

interface MealAggRow extends Record<string, unknown> {
  meals_count: number;
  total_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

interface ScalarAggRow extends Record<string, unknown> {
  total_val: number | null;
}

/**
 * Recompute cached daily totals for `(userId, localDate)` inside the active transaction.
 */
export async function recomputeDailyRollup(
  tx: SqliteExecutor,
  userId: string,
  localDate: string,
  nowIso: string = new Date().toISOString(),
): Promise<DailyRollup> {
  const [mealAgg] = await tx.query<MealAggRow>(
    `SELECT
      COUNT(*) AS meals_count,
      COALESCE(SUM(total_kcal), 0) AS total_kcal,
      COALESCE(SUM(total_protein_g), 0) AS protein_g,
      COALESCE(SUM(total_carbs_g), 0) AS carbs_g,
      COALESCE(SUM(total_fat_g), 0) AS fat_g
     FROM meals
     WHERE user_id = ? AND local_date = ? AND deleted_at IS NULL`,
    [userId, localDate],
  );

  const [waterAgg] = await tx.query<ScalarAggRow>(
    `SELECT COALESCE(SUM(amount_ml), 0) AS total_val
     FROM water_logs
     WHERE user_id = ? AND local_date = ? AND deleted_at IS NULL`,
    [userId, localDate],
  );

  const [weightRow] = await tx.query<{ weight_kg: number }>(
    `SELECT weight_kg
     FROM weight_logs
     WHERE user_id = ? AND local_date = ? AND deleted_at IS NULL
     ORDER BY logged_at DESC
     LIMIT 1`,
    [userId, localDate],
  );

  const [stepsAgg] = await tx.query<ScalarAggRow>(
    `SELECT COALESCE(MAX(steps), 0) AS total_val
     FROM step_logs
     WHERE user_id = ? AND local_date = ? AND deleted_at IS NULL`,
    [userId, localDate],
  );

  const rollup: DailyRollup = {
    userId,
    localDate,
    mealsCount: Number(mealAgg?.meals_count ?? 0),
    totalKcal: Math.round(Number(mealAgg?.total_kcal ?? 0)),
    proteinG: Math.round(Number(mealAgg?.protein_g ?? 0) * 100) / 100,
    carbsG: Math.round(Number(mealAgg?.carbs_g ?? 0) * 100) / 100,
    fatG: Math.round(Number(mealAgg?.fat_g ?? 0) * 100) / 100,
    waterMl: Math.round(Number(waterAgg?.total_val ?? 0)),
    weightKg: weightRow ? Number(weightRow.weight_kg) : null,
    steps: Math.round(Number(stepsAgg?.total_val ?? 0)),
    recomputedAt: nowIso,
  };

  await tx.run(
    `INSERT INTO daily_rollups (
      user_id, local_date, meals_count, total_kcal, protein_g, carbs_g, fat_g,
      water_ml, weight_kg, steps, recomputed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (user_id, local_date) DO UPDATE SET
      meals_count = excluded.meals_count,
      total_kcal = excluded.total_kcal,
      protein_g = excluded.protein_g,
      carbs_g = excluded.carbs_g,
      fat_g = excluded.fat_g,
      water_ml = excluded.water_ml,
      weight_kg = excluded.weight_kg,
      steps = excluded.steps,
      recomputed_at = excluded.recomputed_at`,
    [
      rollup.userId,
      rollup.localDate,
      rollup.mealsCount,
      rollup.totalKcal,
      rollup.proteinG,
      rollup.carbsG,
      rollup.fatG,
      rollup.waterMl,
      rollup.weightKg,
      rollup.steps,
      rollup.recomputedAt,
    ],
  );

  return rollup;
}
