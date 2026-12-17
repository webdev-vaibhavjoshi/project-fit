/**
 * @file Parameterized SQLite query repository for daily rollups, 7-day averages, and streaks.
 */
import type { DailyRollup } from '@nutritrack/shared';
import type { SqliteExecutor } from '../../../db';

interface RollupRow extends Record<string, unknown> {
  user_id: string;
  local_date: string;
  meals_count: number;
  total_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  water_ml: number;
  weight_kg: number | null;
  steps: number;
  recomputed_at: string;
}

export interface RollingAverageSummary {
  daysLogged: number;
  avgKcal: number;
  avgProteinG: number;
  avgCarbsG: number;
  avgFatG: number;
  avgWaterMl: number;
  avgSteps: number;
}

function mapRollupRow(r: RollupRow): DailyRollup {
  return {
    userId: r.user_id,
    localDate: r.local_date,
    mealsCount: Number(r.meals_count),
    totalKcal: Number(r.total_kcal),
    proteinG: Number(r.protein_g),
    carbsG: Number(r.carbs_g),
    fatG: Number(r.fat_g),
    waterMl: Number(r.water_ml),
    weightKg: r.weight_kg === null ? null : Number(r.weight_kg),
    steps: Number(r.steps),
    recomputedAt: r.recomputed_at,
  };
}

/**
 * Fetch daily rollups inside an inclusive `[fromDate, toDate]` window ordered ascending.
 */
export async function listRollupsInRange(
  db: SqliteExecutor,
  userId: string,
  fromDate: string,
  toDate: string,
): Promise<DailyRollup[]> {
  const rows = await db.query<RollupRow>(
    `SELECT * FROM daily_rollups
     WHERE user_id = ? AND local_date BETWEEN ? AND ?
     ORDER BY local_date ASC`,
    [userId, fromDate, toDate],
  );
  return rows.map(mapRollupRow);
}

/**
 * Fetch all daily rollups for `userId` ordered newest first (used for unlimited history/export).
 */
export async function listAllRollups(
  db: SqliteExecutor,
  userId: string,
  limit = 3650,
): Promise<DailyRollup[]> {
  const rows = await db.query<RollupRow>(
    `SELECT * FROM daily_rollups
     WHERE user_id = ?
     ORDER BY local_date DESC
     LIMIT ?`,
    [userId, limit],
  );
  return rows.map(mapRollupRow);
}

/**
 * Compute averages across a list of `DailyRollup` entries without division-by-zero.
 */
export function computeRollingAverage(rollups: ReadonlyArray<DailyRollup>): RollingAverageSummary {
  const count = rollups.length;
  if (count === 0) {
    return {
      daysLogged: 0,
      avgKcal: 0,
      avgProteinG: 0,
      avgCarbsG: 0,
      avgFatG: 0,
      avgWaterMl: 0,
      avgSteps: 0,
    };
  }
  const sums = rollups.reduce(
    (acc, r) => ({
      kcal: acc.kcal + r.totalKcal,
      protein: acc.protein + r.proteinG,
      carbs: acc.carbs + r.carbsG,
      fat: acc.fat + r.fatG,
      water: acc.water + r.waterMl,
      steps: acc.steps + r.steps,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0, water: 0, steps: 0 },
  );

  return {
    daysLogged: count,
    avgKcal: Math.round(sums.kcal / count),
    avgProteinG: Math.round(sums.protein / count),
    avgCarbsG: Math.round(sums.carbs / count),
    avgFatG: Math.round(sums.fat / count),
    avgWaterMl: Math.round(sums.water / count),
    avgSteps: Math.round(sums.steps / count),
  };
}
