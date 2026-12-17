/**
 * @file Public barrel export for the `meals` feature.
 */
export {
  useCreateMealMutation,
  useDeleteMealWithUndo,
  useMealDetail,
  useMealsForDate,
  useUpdateMealMutation,
} from './hooks/use-meals';
export {
  createMealWithItems,
  getMealById,
  listMealsByDate,
  mapMealItemRowToDomain,
  mapMealRowToDomain,
  restoreMeal,
  softDeleteMeal,
  updateMealEntry,
  type CreateMealInput,
  type NewMealItemInput,
} from './repositories/meals-repository';
export { MealDetailScreen } from './screens/meal-detail-screen';
export { MealsScreen } from './screens/meals-screen';
