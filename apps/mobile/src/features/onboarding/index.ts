/**
 * @file Public barrel export for the `onboarding` feature (3.1-3.13).
 */
export {
  commitOnboardingPlan,
  computeDraftTargets,
  useOnboardingStore,
} from './hooks/use-onboarding';
export {
  AboutYouStep,
  ActivityStep,
  AgeGateStep,
  GoalStep,
  MeasurementsStep,
  PaceStep,
} from './screens/onboarding-steps-a';
export {
  AllSetStep,
  CoachMarkTourOverlay,
  DailyRhythmStep,
  FoodPrefsStep,
  RemindersStep,
  SmartLogSetupStep,
  YourPlanStep,
} from './screens/onboarding-steps-b';
