/**
 * @file Public barrel export for the `body` feature (weight, water, steps).
 */
export {
  useBodyMetrics,
  useLogWeightMutation,
  useQuickWaterMutation,
  useUpsertStepsMutation,
} from './hooks/use-body';
export {
  listStepLogs,
  listWaterLogsByDate,
  listWeightLogs,
  logWater,
  logWeight,
  mapStepRowToDomain,
  mapWaterRowToDomain,
  mapWeightRowToDomain,
  upsertSteps,
} from './repositories/body-repository';
export { BodyStepsScreen, BodyWaterScreen, BodyWeightScreen } from './screens/body-screens';
