/**
 * @file Body tracking TanStack Query hooks and mutations for weight, water, and steps logs.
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
 * Water logging mutation invalidating body and dashboard queries.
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
        label: `+${amountMl} ml`,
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

/**
 * Body weight logging mutation updating rollups atomically.
 */
export function useLogWeightMutation(localDate: string) {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.session?.userId ?? LOCAL_ANON_USER_ID);

  return useMutation({
    mutationFn: async (input: { weightKg: number; notes?: string }) => {
      const deviceId = await getOrCreateDeviceId();
      return logWeight(undefined, {
        userId,
        localDate,
        tzOffsetMin: -new Date().getTimezoneOffset(),
        weightKg: input.weightKg,
        notes: input.notes,
        deviceId,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['body'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      showToast('Weight logged', { tone: 'success' });
    },
  });
}

/**
 * Steps logging mutation supporting `add` delta vs `set` daily total.
 */
export function useUpsertStepsMutation(localDate: string) {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.session?.userId ?? LOCAL_ANON_USER_ID);

  return useMutation({
    mutationFn: async (input: { steps: number; mode: 'add' | 'set'; notes?: string }) => {
      const deviceId = await getOrCreateDeviceId();
      return upsertSteps(undefined, {
        userId,
        localDate,
        tzOffsetMin: -new Date().getTimezoneOffset(),
        steps: input.steps,
        mode: input.mode,
        notes: input.notes,
        deviceId,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['body'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      showToast('Steps saved', { tone: 'success' });
    },
  });
}

export { logWeight, upsertSteps };
