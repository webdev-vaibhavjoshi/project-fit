/**
 * @file Summary and rollup repository additions that acquire the local SQLite singleton directly.
 */
import {
  computeRollingAverage,
  listAllRollups,
  listRollupsInRange,
  type RollingAverageSummary,
} from '../repositories/summary-repository';
import type { DailyRollup } from '@nutritrack/shared';
import { getDatabase } from '../../../db';

/**
 * Fetch all daily rollups for `userId` from the local encrypted SQLite database.
 */
export async function fetchAllRollups(userId: string, limit = 3650): Promise<DailyRollup[]> {
  const db = await getDatabase();
  return listAllRollups(db, userId, limit);
}

/**
 * Fetch daily rollups for `[fromDate, toDate]` from the local encrypted SQLite database.
 */
export async function fetchRollupsInRange(
  userId: string,
  fromDate: string,
  toDate: string,
): Promise<DailyRollup[]> {
  const db = await getDatabase();
  return listRollupsInRange(db, userId, fromDate, toDate);
}

/**
 * Pure aggregation wrapper calculating consecutive active logging streak and best streak.
 */
export function computeStreaks(
  rollups: ReadonlyArray<DailyRollup>,
  todayIso: string,
): {
  currentStreak: number;
  bestStreak: number;
  totalDays: number;
} {
  const activeDates = new Set(
    rollups
      .filter((r) => r.mealsCount > 0 || r.totalKcal > 0 || r.waterMl > 0 || r.steps > 0)
      .map((r) => r.localDate),
  );
  const sorted = [...activeDates].sort();
  if (sorted.length === 0) {
    return { currentStreak: 0, bestStreak: 0, totalDays: 0 };
  }

  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = Date.parse(`${sorted[i - 1]}T00:00:00Z`);
    const curr = Date.parse(`${sorted[i]}T00:00:00Z`);
    if (curr - prev === 86_400_000) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }

  let currentStreak = 0;
  let cursorMs = Date.parse(`${todayIso}T00:00:00Z`);
  // If nothing logged yet today, count backwards starting from yesterday cleanly.
  if (!activeDates.has(todayIso)) {
    cursorMs -= 86_400_000;
  }
  while (activeDates.has(new Date(cursorMs).toISOString().slice(0, 10))) {
    currentStreak += 1;
    cursorMs -= 86_400_000;
  }

  return { currentStreak, bestStreak: best, totalDays: activeDates.size };
}

export { computeRollingAverage, type RollingAverageSummary };
