/**
 * @file Public barrel export for the `meals` feature.
 */
export { useDeleteMealWithUndo, useMealsForDate } from './hooks/use-meals';
export {
  createMealWithItems,
  listMealsByDate,
  mapMealItemRowToDomain,
  mapMealRowToDomain,
  restoreMeal,
  softDeleteMeal,
  type CreateMealInput,
  type NewMealItemInput,
} from './repositories/meals-repository';
export { MealsScreen } from './screens/meals-screen';
