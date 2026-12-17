/**
 * @file Summary feature TanStack Query hooks exposing daily rollups, averages, and streaks.
 */
import { LOCAL_ANON_USER_ID } from '@nutritrack/shared';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../auth';
import { getActiveGoal, getUserProfile, getUserSettings } from '../../profile';
import {
  computeRollingAverage,
  computeStreaks,
  fetchAllRollups,
  fetchRollupsInRange,
} from '../repositories/summary-queries';

/**
 * Compute ISO YYYY-MM-DD shifted by `deltaDays` relative to `baseIso`.
 */
export function shiftIsoDate(baseIso: string, deltaDays: number): string {
  const ms = Date.parse(`${baseIso}T00:00:00Z`) + deltaDays * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Query active profile, goal, settings, all rollups, and selected window metrics.
 */
export function useDashboardData(fromDate: string, toDate: string) {
  const userId = useAuthStore((s) => s.session?.userId ?? LOCAL_ANON_USER_ID);
  const todayIso = new Date().toISOString().slice(0, 10);

  return useQuery({
    queryKey: ['dashboard', userId, fromDate, toDate],
    queryFn: async () => {
      const [profile, goal, settings, rangeRollups, allRollups] = await Promise.all([
        getUserProfile(undefined, userId),
        getActiveGoal(undefined, userId),
        getUserSettings(undefined, userId),
        fetchRollupsInRange(userId, fromDate, toDate),
        fetchAllRollups(userId, 3650),
      ]);

      const todayRollup = allRollups.find((r) => r.localDate === todayIso) ?? {
        userId,
        localDate: todayIso,
        mealsCount: 0,
        totalKcal: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        waterMl: 0,
        weightKg: null,
        steps: 0,
        recomputedAt: new Date().toISOString(),
      };

      const avg = computeRollingAverage(rangeRollups);
      const streak = computeStreaks(allRollups, todayIso);

      return {
        userId,
        todayIso,
        profile,
        goal,
        settings,
        todayRollup,
        rangeRollups,
        allRollups,
        avg,
        streak,
      };
    },
  });
}
