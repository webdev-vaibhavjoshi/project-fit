/**
 * @file Public barrel export for the `foods` feature.
 */
export {
  listFoods,
  mapFoodRowToDomain,
  resolveLocalFoodMatch,
  saveFood,
  toggleFoodFavorite,
  type FoodResolutionMatch,
} from './repositories/foods-repository';
