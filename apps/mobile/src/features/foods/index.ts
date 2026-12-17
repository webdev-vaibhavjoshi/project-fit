/**
 * @file Public barrel export for the `foods` feature.
 */
export {
  useFoodDetail,
  useFoodLibrary,
  useSaveCustomFoodMutation,
  useToggleFoodFavoriteMutation,
} from './hooks/use-foods';
export {
  getFoodById,
  listFoods,
  mapFoodRowToDomain,
  resolveLocalFoodMatch,
  saveFood,
  toggleFoodFavorite,
  type FoodResolutionMatch,
} from './repositories/foods-repository';
export {
  CreateCustomFoodScreen,
  FoodDetailScreen,
  FoodLibraryScreen,
} from './screens/food-library-screens';
export {
  GeminiNutritionEngine,
  defaultNutritionEngine,
  parseMealSegments,
  resizeImageFileToJpegBase64,
  type GeminiEstimatedUnit,
  type NutritionEngine,
  type ParsedMealSegment,
  type ResolvedMealItemDraft,
} from './services/nutrition-engine';
