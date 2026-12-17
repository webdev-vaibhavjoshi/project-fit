/**
 * @file Body tracking TanStack Query hooks for weight, water, and steps logs.
 */
import { LOCAL_ANON_USER_ID } from '@nutritrack/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { showToast } from '../../../components/ui';
import { getOrCreateDeviceId } from '../../../lib/keystore';
import { useAuthStore } from '../../auth';
import {
  listStepLogs,
  listWaterLogsByDate,
  listWeightLogs,
  logWater,
  logWeight,
  upsertSteps,
} from '../repositories/body-repository';

/**
 * Fetch body logs (weight history, today water, steps history).
 */
export function useBodyMetrics(localDate: string) {
  const userId = useAuthStore((s) => s.session?.userId ?? LOCAL_ANON_USER_ID);
  return useQuery({
    queryKey: ['body', userId, localDate],
    queryFn: async () => {
      const [weights, waterToday, stepsHistory] = await Promise.all([
        listWeightLogs(undefined, userId, 60),
        listWaterLogsByDate(undefined, userId, localDate),
        listStepLogs(undefined, userId, 60),
      ]);
      const totalWaterMl = waterToday.reduce((sum, w) => sum + w.amountMl, 0);
      const todaySteps = stepsHistory
        .filter((s) => s.localDate === localDate)
        .reduce((max, s) => Math.max(max, s.steps), 0);

      return { weights, waterToday, totalWaterMl, stepsHistory, todaySteps };
    },
  });
}

/**
 * Quick water logging mutation invalidating body and dashboard queries.
 */
export function useQuickWaterMutation(localDate: string) {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.session?.userId ?? LOCAL_ANON_USER_ID);

  return useMutation({
    mutationFn: async (amountMl: number) => {
      const deviceId = await getOrCreateDeviceId();
      return logWater(undefined, {
        userId,
        localDate,
        tzOffsetMin: -new Date().getTimezoneOffset(),
        amountMl,
        label: `+${amountMl} ml quick add`,
        deviceId,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['body'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      showToast('Water logged', { tone: 'success' });
    },
  });
}

export { logWeight, upsertSteps };
