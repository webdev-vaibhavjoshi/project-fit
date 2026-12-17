/**
 * @file Public barrel export for the `meals` feature.
 */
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
