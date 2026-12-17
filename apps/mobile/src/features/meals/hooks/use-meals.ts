/**
 * @file Meals feature TanStack Query hooks exposing per-date meal logs, detail, edits, and undo delete.
 */
import { LOCAL_ANON_USER_ID, type MealSlot } from '@nutritrack/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { showToast } from '../../../components/ui';
import { getOrCreateDeviceId } from '../../../lib/keystore';
import { useAuthStore } from '../../auth';
import {
  createMealWithItems,
  getMealById,
  listMealsByDate,
  restoreMeal,
  softDeleteMeal,
  updateMealEntry,
  type CreateMealInput,
} from '../repositories/meals-repository';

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
 * Fetch a single meal and its line items for 5.5 MealDetailScreen.
 */
export function useMealDetail(mealId: string) {
  return useQuery({
    queryKey: ['meal', mealId],
    queryFn: () => getMealById(undefined, mealId),
    enabled: Boolean(mealId),
  });
}

/**
 * Persist a newly logged meal + snapshot items atomically.
 */
export function useCreateMealMutation() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.session?.userId ?? LOCAL_ANON_USER_ID);

  return useMutation({
    mutationFn: async (input: Omit<CreateMealInput, 'userId' | 'deviceId'>) => {
      const deviceId = await getOrCreateDeviceId();
      return createMealWithItems(undefined, { ...input, userId, deviceId });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['meals'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['foods'] });
      showToast('Added to Meal log', { tone: 'success' });
    },
  });
}

/**
 * Update an existing meal entry (5.9 EditEntrySheet).
 */
export function useUpdateMealMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      mealId: string;
      title: string;
      slot: MealSlot;
      totalKcal: number;
      totalProteinG: number;
      totalCarbsG: number;
      totalFatG: number;
      notes?: string;
    }) => {
      const deviceId = await getOrCreateDeviceId();
      return updateMealEntry(undefined, { ...input, deviceId });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['meal'] });
      await queryClient.invalidateQueries({ queryKey: ['meals'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      showToast('Meal updated', { tone: 'success' });
    },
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
