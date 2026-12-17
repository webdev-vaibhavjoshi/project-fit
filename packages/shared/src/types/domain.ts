/**
 * @file Canonical domain entity and DTO interfaces shared across mobile, API, and sync.
 */
import type {
  ActivityLevel,
  BiologicalSex,
  GoalType,
  PacePreset,
} from '../nutrition/calculator.js';
import type {
  FoodSource,
  MealSlot,
  MealSource,
  ResolutionSource,
  StepSource,
} from '../schemas/domain.js';

export type ThemeMode = 'light' | 'dark' | 'system';
export type DensityMode = 'rich' | 'compact';
export type WeightUnit = 'kg' | 'lb';
export type WaterUnit = 'l' | 'ml' | 'oz';
export type HeightUnit = 'cm' | 'ft_in';
export type ReminderKind =
  'meal_breakfast' | 'meal_lunch' | 'meal_dinner' | 'water' | 'weight' | 'steps';

export interface SyncMetadata {
  version: number;
  deviceId: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface UserProfile extends SyncMetadata {
  userId: string;
  displayName: string;
  sex: BiologicalSex;
  birthDate: string;
  heightCm: number;
  activityLevel: ActivityLevel;
  dietPreference: string;
  cuisineFocus: string;
}

export interface UserSettings extends SyncMetadata {
  userId: string;
  theme: ThemeMode;
  density: DensityMode;
  weightUnit: WeightUnit;
  waterUnit: WaterUnit;
  heightUnit: HeightUnit;
  appLockEnabled: boolean;
  hideInRecents: boolean;
  smartLogEnabled: boolean;
}

export interface UserGoal extends SyncMetadata {
  id: string;
  userId: string;
  goalType: GoalType;
  pacePreset: PacePreset;
  startWeightKg: number;
  targetWeightKg: number;
  kcalMin: number;
  kcalMax: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterL: number;
  stepsTarget: number;
  weeklyPaceMinKg: number;
  weeklyPaceMaxKg: number;
  isManualOverride: boolean;
  isActive: boolean;
  effectiveFrom: string;
}

export interface Reminder extends SyncMetadata {
  id: string;
  userId: string;
  kind: ReminderKind;
  timeHhmm: string;
  daysMask: number;
  enabled: boolean;
}

export interface Food extends SyncMetadata {
  id: string;
  ownerUserId: string | null;
  name: string;
  normKey: string;
  unit: string;
  gramsPerUnit: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  source: FoodSource;
  confidence: number;
  verified: boolean;
  isFavorite: boolean;
  useCount: number;
  lastUsedAt: string | null;
}

export interface FoodAlias extends SyncMetadata {
  id: string;
  foodId: string;
  ownerUserId: string | null;
  aliasText: string;
  normAlias: string;
}

export interface MealItem extends SyncMetadata {
  id: string;
  mealId: string;
  userId: string;
  foodId: string | null;
  itemName: string;
  qty: number;
  unit: string;
  grams: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  resolutionSource: ResolutionSource;
}

export interface Meal extends SyncMetadata {
  id: string;
  userId: string;
  localDate: string;
  tzOffsetMin: number;
  loggedAt: string;
  slot: MealSlot;
  title: string;
  source: MealSource;
  totalKcal: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  notes: string;
  items?: MealItem[];
}

export interface WaterLog extends SyncMetadata {
  id: string;
  userId: string;
  localDate: string;
  tzOffsetMin: number;
  loggedAt: string;
  amountMl: number;
  label: string;
}

export interface WeightLog extends SyncMetadata {
  id: string;
  userId: string;
  localDate: string;
  tzOffsetMin: number;
  loggedAt: string;
  weightKg: number;
  notes: string;
}

export interface StepLog extends SyncMetadata {
  id: string;
  userId: string;
  localDate: string;
  tzOffsetMin: number;
  loggedAt: string;
  steps: number;
  source: StepSource;
  notes: string;
}

export interface UserMilestone extends SyncMetadata {
  id: string;
  userId: string;
  milestoneKey: string;
  achievedAt: string;
  valueNum: number;
}

export interface DailyRollup {
  userId: string;
  localDate: string;
  mealsCount: number;
  totalKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  weightKg: number | null;
  steps: number;
  recomputedAt: string;
}
