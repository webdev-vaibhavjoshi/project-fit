/**
 * @file Meals feature TanStack Query hooks exposing per-date meal logs and undoable deletion.
 */
import { LOCAL_ANON_USER_ID } from '@nutritrack/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { showToast } from '../../../components/ui';
import { getOrCreateDeviceId } from '../../../lib/keystore';
import { useAuthStore } from '../../auth';
import { listMealsByDate, restoreMeal, softDeleteMeal } from '../repositories/meals-repository';

/**
 * Fetch active meals for a single `localDate`.
 */
export function useMealsForDate(localDate: string) {
  const userId = useAuthStore((s) => s.session?.userId ?? LOCAL_ANON_USER_ID);
  return useQuery({
    queryKey: ['meals', userId, localDate],
    queryFn: () => listMealsByDate(undefined, userId, localDate),
  });
}

/**
 * Soft-delete a meal and show top Undo toast restoring the entry cleanly if tapped.
 */
export function useDeleteMealWithUndo(localDate: string) {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.session?.userId ?? LOCAL_ANON_USER_ID);

  return useMutation({
    mutationFn: async (mealId: string) => {
      const deviceId = await getOrCreateDeviceId();
      await softDeleteMeal(undefined, mealId, deviceId);
      return { mealId, deviceId };
    },
    onSuccess: async ({ mealId, deviceId }) => {
      await queryClient.invalidateQueries({ queryKey: ['meals', userId, localDate] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      showToast('Meal removed', {
        tone: 'default',
        actionLabel: 'Undo',
        durationMs: 4000,
        onAction: async () => {
          await restoreMeal(undefined, mealId, deviceId);
          await queryClient.invalidateQueries({ queryKey: ['meals', userId, localDate] });
          await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
          showToast('Meal restored', { tone: 'success' });
        },
      });
    },
  });
}
