/**
 * @file TanStack Query hooks for Food Library search, custom foods, favorites, and resolver.
 */
import { LOCAL_ANON_USER_ID } from '@nutritrack/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { showToast } from '../../../components/ui';
import { getOrCreateDeviceId } from '../../../lib/keystore';
import { useAuthStore } from '../../auth';
import {
  getFoodById,
  listFoods,
  saveFood,
  toggleFoodFavorite,
} from '../repositories/foods-repository';

/**
 * List foods matching query + favorite filter with User > Seed > AI priority.
 */
export function useFoodLibrary(searchTerm: string, onlyFavorites = false) {
  const userId = useAuthStore((s) => s.session?.userId ?? LOCAL_ANON_USER_ID);
  return useQuery({
    queryKey: ['foods', userId, searchTerm, onlyFavorites],
    queryFn: () => listFoods(undefined, userId, searchTerm, onlyFavorites),
  });
}

/**
 * Fetch a single food record by ID for 6.3 FoodDetailScreen.
 */
export function useFoodDetail(foodId: string) {
  return useQuery({
    queryKey: ['food', foodId],
    queryFn: () => getFoodById(undefined, foodId),
    enabled: Boolean(foodId),
  });
}

/**
 * Save a user-created or user-edited custom food (`source = 'user'`).
 */
export function useSaveCustomFoodMutation() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.session?.userId ?? LOCAL_ANON_USER_ID);

  return useMutation({
    mutationFn: async (input: {
      id?: string;
      name: string;
      unit: string;
      gramsPerUnit: number;
      kcal: number;
      proteinG: number;
      carbsG: number;
      fatG: number;
    }) => {
      const deviceId = await getOrCreateDeviceId();
      return saveFood(undefined, {
        ...input,
        ownerUserId: userId,
        source: 'user',
        verified: true,
        confidence: 1,
        deviceId,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['foods'] });
      await queryClient.invalidateQueries({ queryKey: ['food'] });
      showToast('Food saved to library', { tone: 'success' });
    },
  });
}

/**
 * Toggle favorite star on a food item.
 */
export function useToggleFoodFavoriteMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (foodId: string) => {
      const deviceId = await getOrCreateDeviceId();
      return toggleFoodFavorite(undefined, foodId, deviceId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['foods'] });
      await queryClient.invalidateQueries({ queryKey: ['food'] });
    },
  });
}
